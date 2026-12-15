# @udixio/motion: the end-to-end slice (step 3/8)

Date: 2026-11-28. Branch: `feat/anime`. Status: design; tasks 1/35 to 6/35 of the plan are coded and gate 1/3 is passed (its verdict and rulings are §4.4). Revision 2, after review 12
(`.superpowers/sdd/2026-11-17-animation-docs/review12-step3-components-30.md`); what it changed is listed in §13. It implements a slice of the model spec
(`docs/superpowers/specs/2026-11-28-motion-model-design.md`, revision 2, called "the model" below) and settles the
three questions its §7.7 hands to this step (review 11: C1, C3, C4).

Tags: **[Doc]** read in the repository's code or in an official documentation (the source is named); **[Design]** a choice
of this spec; **[Hyp]** an assumption; **[Test]** to be measured before it is relied on.

Sources read. The model in full; the joint plan (§2.9 and its acceptance); reviews 10 and 11; `CLAUDE.md`. In
`packages/motion/src`: `bind.ts`, `define-motion.ts`, `motion-spec.ts`, `play.ts`, `animate.ts`, `contract.ts`,
`policy.ts`, `viewport.ts`, `flip.ts`, `hidden-presence.ts`, `slots.ts`, `presets.ts`, `feature-loader.ts`,
`continuous.ts`, `scroll.ts`, `amplitude.ts`, `motion-style.ts`, `named-motion.ts`, `timing-integration.ts`,
`compose.ts`, `spring.ts`, `spring-step.ts`, `index.ts`, `providers/waapi.ts`, the first half of `connect.ts`, the
flush of `layout/flush.ts` and the head of `layout/flight.ts`, the manifest's `spec`, `reserved` and `defaults`;
`.size-limit.json`, `size-report.json`, `vite.config.mts`; `packages/core/src/lib/dom/press.ts`; React `Motion.tsx`
and `hooks/useMotion.ts`. Official pages fetched on 2026-11-28: MDN (`KeyframeEffect.composite`, `Element.animate()`,
"Using the Web Animations API", `Animation.persist()`, `Animation.startTime`, `CSS.registerProperty()`, `@property`),
the CSS Transforms Level 2 editor's draft (drafts.csswg.org), Chrome's "non-composited animations" page. Not done: nothing
was run in a browser; `Presence.tsx`, the Angular and Svelte adapters and the rest of the layout engine were not re-read.

Positions: this is step 3/8. Inside it, the gates of §10 are written gate n/3 and the spike cases S n/10.

---

## 1. Scope

### 1.1 In the slice

One end-to-end path, in HTML and in React, reduced motion included, **beside** the old model (the model, §7.7: step 3/8
only adds).

| Part             | What the slice builds                                                                                                                                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The motion       | A spec without a verb: `keyframes` (one or several `StyleKeyframe`s: any CSS property, the shorthands `x`, `y`, `scale`, `scaleX`, `scaleY`, `rotate`, numbers or strings with a unit), `timing` (a spring token or a curve), `delay`, `reduced`. One reader and one player for it. |
| The registry     | Claims per channel, the nine levels of the model's §3.5, hand-back without a jump, kept frames, `atEnd`.                                                                                                                                                                            |
| The triggers     | `presence` (event, two slots), `hover` and `press` (state), `scroll` (driver, with its JavaScript implementation), and `defineTrigger` with the three contracts. A manual play (`Attachment.play`).                                                                                 |
| The entry points | `attach()`, `getBinding()`; the HTML attributes of the four triggers in `connectMotion()`; the React props `presence`, `hover`, `press`, `scroll`, `triggers`, `onMotionStart`, `onMotionEnd` on `<Motion>` and the object form of `useMotion`.                                     |
| Steering         | The events `motion-start` and `motion-end`; the mark `data-motion-phase`.                                                                                                                                                                                                           |
| Reduced motion   | The four forms and a keyframe, with the default of each of the four triggers; the policy, `--udx-motion: none` and a scale of 0.                                                                                                                                                    |
| The scale        | The new path multiplies durations and delays and never a distance; it accepts a scale above 1.                                                                                                                                                                                      |
| Coexistence      | A legacy binding claims its channels in the registry (§5); a trigger given both ways is the new one.                                                                                                                                                                                |
| Layout           | A card with a legacy layout motion and a new `hover` or `press` on `y` or `scale`: neither a jump nor a lost state (the model, §3.5).                                                                                                                                               |
| Presets          | `grow` and `dip` are added; `fade`, `rise`, `shake`, `parallax`, `breathe`, `blink` keep one definition.                                                                                                                                                                            |
| Measures         | The weight of every entry; the interrupted hover (§7.5); the first frame of a `scroll` motion while its module loads, and of Svelte server content (the two gaps of the model's §7.6).                                                                                              |
| Svelte           | One change only: the attachment binds without an entry on content that was in the page before it was attached (§3.7; the model, §7.6). It stays on the old writing.                                                                                                                 |
| The demo         | A fixture page for the maintainer (§9).                                                                                                                                                                                                                                             |

### 1.2 Not in the slice

| Left out                                                                                                                                                                                                                                                                                                                                                                          | Step                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `timingBy`, `iterations`, `alternate`, `offset` and `easing` per keyframe, a free spring (`SpringParams`), **the per-axis split (`channel-split.ts`, §4.2), with `timingBy`, its other user**, the keyframe shorthands `draw` and `along`, `%` in the layout engine, the `transform` warning, `animateStyle` taking a motion, `atEnd` or `events`, the presets `trace` and `spin` | 4/8                    |
| `change`, `inView`, `focus`, app `states`, `pointer`, `loop`, the new writing of `layout`; `hold: false`; the target options `stagger`, `split`, `shared`; the presence option `flow`; `--udx-motion-<trigger>` and the Tailwind utility; `reserveMotion` by channel; Angular and Svelte; every removal                                                                           | 5/8                    |
| The handle's `speed`, `progress`, `finish()`; sequences; the presence group; derived values                                                                                                                                                                                                                                                                                       | 6/8                    |
| `drag`, `swipe`, `reorder`                                                                                                                                                                                                                                                                                                                                                        | 7/8                    |
| The server render of a first keyframe (`enterOnAttach: true` on server content)                                                                                                                                                                                                                                                                                                   | 5/8, with the adapters |

**Deviations from the model**, all narrow; each is to be carried into the model spec when this one is accepted
[Design]:

1. **`trace` and `spin` are not added at step 3/8** (the model's §2.5 says the four new names arrive together). `trace`
   needs the `draw` shorthand in the new reader (4/8) and `spin` needs the new `loop` (5/8): a preset that no new
   trigger can play is a trap in the docs. `grow` and `dip` arrive now.
2. **`Attachment` gains `setPresent(present)`**, which returns the outcome of the entry or the exit (§3.3). The model's §4
   only has `update({ present })`, which returns nothing; an adapter needs the promise to keep the element rendered.
3. **The new presence never writes the old mark.** The model's §7.7 says `data-motion-presence` "keeps being written
   with its old values beside" the new one. That attribute is now the author's (`data-motion-presence="rise"`), so only
   a legacy binding writes the old values there, and the three old values become reserved motion names (§3.6).
4. **A scale above 1 is accepted by the new path from this step** (§3.1), and by the old path from the task of §5.3.
   Review 12 reads the model as keeping the scale "clamped to 0..1"; its §3.1.2, as committed, drops the upper bound.
   Listed so that the two texts are checked against each other when the model is next touched.
5. **A kept frame survives a `release`** (§3.4): the sense review 11 recommended (C2). Listed for the same reason: the
   model's §3.5 must say it in one sentence only.
6. **Until step 4/8, two claims on the two axes of one property do not run side by side**: the per-axis split is
   decided here and built with `timingBy` (§4.2). Meanwhile the higher claim holds the property, the other axis keeps
   the value it had (it is never set to 0, §3.1), and the lower claim is covered. The model's §3.5 ("a hover on `y` and
   an app state on `x` never meet") is true from step 4/8.

---

## 2. Files

New modules of `packages/motion/src` (one responsibility each). None of them imports `bind.ts`, `play.ts`, the kinds
of `slots.ts` or `named-motion.ts`: the new model must tree-shake away from the old one (§6).

| Module                                                                                   | Holds                                                                                                                                 | Entry                          |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `keyframes.ts`                                                                           | `StyleKeyframe`, `SPATIAL_PROPERTIES`, `readKeyframes`, `channelsOf`, `toWaapiKeyframes`                                              | core                           |
| `timing-plan.ts`                                                                         | The default timing per property and per contract; the scaled duration and delay                                                       | core                           |
| `reduced-form.ts`                                                                        | The reduced form of a play: which properties animate, which are set at once                                                           | core                           |
| `claims.ts`                                                                              | The registry of claims of an element                                                                                                  | core                           |
| `axis-base.ts`                                                                           | The read of the two axes of `translate` and `scale` from the computed style (§3.1); what step 4/8 builds the split on                 | core                           |
| `player.ts`                                                                              | The one function that turns a plan into WAAPI animations and a handle; the `StateTween` type and its slot                             | core                           |
| `trigger.ts`                                                                             | The three contracts, `defineTrigger`, the registry of triggers, the reserved names                                                    | core                           |
| `attach.ts`                                                                              | `attach`, `Attachment`, `Binding`, `getBinding`, the waiting for an undefined name                                                    | core                           |
| `triggers/presence.ts`                                                                   | The presence trigger                                                                                                                  | core                           |
| `presence-state.ts`                                                                      | What the old and the new presence share, moved out of `bind.ts`: `inert`, the focus that an exit moves, the phase mark and its reader | core                           |
| `events.ts`                                                                              | `motion-start`, `motion-end`                                                                                                          | core                           |
| `inserted.ts`                                                                            | `watchInsertions`, `insertedByScript`: whether an element was added by a script or was page content (§3.7)                            | core                           |
| `triggers/hover.ts`, `triggers/press.ts`, `press.ts`, `state-tween.ts`, `state-entry.ts` | The two state triggers, `press()` (see below), and the state tween that ships (§3.4, §9.2)                                            | `states`, loaded on first use  |
| `triggers/scroll.ts`, `scroll-progress.ts`, `driver-entry.ts`                            | The scroll driver, its timeline and its JavaScript measure                                                                            | `drivers`, loaded on first use |

- **The "Entry" column after the weight ruling (§6.2)**: `core` stays true for `trigger.ts`, `presence-state.ts`,
  `inserted.ts`, the reader's part of `keyframes.ts` (`readKeyframes`, `isMotionFrames`, the types) and the facade
  of `attach.ts`. Everything else the table gives to `core` is in the **`engine`** entry, loaded on first use:
  `claims.ts`, `player.ts`, `axis-base.ts`, `timing-plan.ts` (except `resolveWaapiTiming` and `waapiSupport`, which
  the old path imports), `reduced-form.ts` (except `readReducedWord`), the rest of `keyframes.ts`, `events.ts`,
  `triggers/presence.ts`, and two new modules: `attachment.ts` (what `attach` binds) and `html-attributes.ts` (the
  reading of §3.10's attributes). `engine-entry.ts` is its entry.
- `feature-loader.ts` gains `loadEngine` / `engineModule`, `loadStates` / `statesModule` and `loadDrivers` /
  `driversModule`, written as the five loaders it has [Doc: `feature-loader.ts`]. `loadStates` and `loadDrivers`
  resolve after `loadEngine`.
- `scroll-progress.ts` is the measure of the scroll value, moved out of `value-binding.ts` so that both use it; the
  `value` entry keeps its behaviour and its spec.
- `state-tween.ts` is not created at this step (§3.4): the `states` entry holds the two triggers, `press()` and
  `state-entry.ts`. **After gate 2/3** it is created (§9.2), with `spring-samples.ts`, the one sampler of a spring
  with a velocity, which `state-tween.ts` and `layout/flight.ts` share: a chunk of its own, in neither the core nor
  the engine.
- **`press()` is copied, not moved, at this step.** `packages/motion/src/press.ts` is the text of
  `packages/core/src/lib/dom/press.ts`, exported from the `states` entry, its types from the main entry. Core keeps
  its own file until step 5/8, where the model's move is made (core imports it from motion, and `state-layer.ts` with
  it). Reason: step 3/8 only adds, and core's file and its tests stay untouched. The two files are the same text for two
  steps; the task of step 5/8 deletes core's.
- Edited: `define-motion.ts` (a spec without a verb, the reserved names), `manifest.ts` (fields added only),
  `presets.ts`, `connect.ts`, `bind.ts` (the legacy claims and the phase mark, §5), `index.ts`, `scope-entry.ts`,
  `layout/flush.ts` and `layout.ts` (§3.9), `vite.config.mts`, `package.json` (both export blocks),
  `.size-limit.json`, `size-report.json`; React `Motion.tsx`, `hooks/useMotion.ts`; Svelte
  `motion.attachment.svelte.ts` (the hydration default only).

---

## 3. The new core surface

### 3.1 The motion

```ts
/** One keyframe: CSS values by camelCase property or custom property, and the shorthands. */
type StyleKeyframe = Record<string, string | number | null> & {
  offset?: number;
};

/** A motion of the new model: no verb. */
interface VerblessSpec {
  keyframes: StyleKeyframe | readonly StyleKeyframe[];
  timing?: SpringRef | CurveTiming;
  /** Milliseconds before it starts. */
  delay?: number;
  reduced?: 'fade' | 'end' | 'start' | 'none' | StyleKeyframe;
  verb?: never;
}
type MotionSpec = LegacySpec | VerblessSpec; // LegacySpec is today's MotionDocument['spec']
type MotionSource = MotionName | MotionRef | MotionSpec;
```

- `StyleKeyframe` moves from `animate.ts` to `keyframes.ts`; `animate.ts` re-exports it and is otherwise untouched.
  `offset` stays in the type because `animateStyle` takes it; the new triggers reject it in development until step 4/8.
- **`defineMotion(name, spec)`** accepts both shapes. A spec with a `verb` goes through today's validation, unchanged. A
  spec without one is validated structurally in development (known keys; at least one keyframe; each keyframe has at
  least one property; a timing of a known form; `delay` finite and not negative), then frozen. Named definitions keep
  the canonical cache; **an inline spec is validated and frozen, and not retained**: `attach` keeps the content key of
  the spec it holds (`JSON.stringify` of the frozen copy) and compares it at `update` (the model, §3.1).
- **What a new entry point reads from a spec that has a verb** (C3): `keyframes`, `timing` and `reduced`, and nothing
  else. `verb`, `interrupt`, `stagger`, `origin`, `split`, `exit`, `shared`, `repeat`, `axis`, `range`,
  `pause` and `reason` are ignored, silently: the presets carry some of them and a report per use would be noise.
  So `presence: 'rise'` does not cascade (`rise` carries `stagger: 'normal'`), and `scroll: 'parallax'` plays over
  the trigger's own `range`, not the spec's `'cross'` [Doc: `presets.ts`]. The old words of `reduced` are read as
  the new ones: `instant` is `end`, `static` is `none`. A legacy keyframe that carries `draw` or `along` is
  reported once per motion in development and those two fields are skipped, until step 4/8.
- **An old entry point given a spec without a verb** [Design; review of task 5/35]. Two rules, by whether the entry
  point binds now or may bind later:
  - `motion()` binds now, and **throws** a `TypeError` that names the new one:
    `motion() needs a spec with a verb; attach(element, { presence: … }) takes this one`. Nothing is created before the
    throw.
  - `motionWhenDefined()` and `motionsWhenDefined()` may bind later, in a definition listener, where a throw has no
    caller (`defineMotion` swallows it, the list is never ordered and a play that waited is lost). They **never throw
    for a source without a verb, whenever and however it is known**: a name defined before the call or after it, a
    reference, an inline spec. That source gets no binding (`binding` stays undefined and `pending` becomes false,
    exactly as for a verb the caller does not admit), the list is ordered and a play that waited is asked again as
    after any other definition, and development reports it once per call:
    `[@udixio/motion] "lift" ignored: a motion without a verb is not bound by motionWhenDefined(); attach() takes it.`
    (`An inline motion` in place of the quoted name when the source has none; `motionsWhenDefined()` names itself).
  - Why one rule for both timings: the outcome of a deferred call must not depend on the order in which the page
    defines its names, and a list is bound whole or reported, never left half bound by a throw in its middle. It is
    what the scanner already does for `data-motion` [Doc: `connect.ts`, `bindRef`]. Why `motion()` still throws: it
    has a caller, and a spec it cannot play is a mistake of that caller's code, as an unknown name is.
  - Both rules last as long as the old entry points: they go with the removal that ends step 5/8.
- **Reserved motion names are a list of their own** [Design; review of task 5/35]: `reserved.motionNames` in the
  manifest (a field added), with `entering`, `present`, `exiting` (the words of the old mark, §3.6), and `presence`,
  `emphasis`, `layout`, `view`, `loop`, `hover`, `focus`, `scroll`, `pointer`, `change`, `none` (a kind or a
  trigger is never a motion name; `none` is a value of `exit`). `press` joins them at the end of step 5/8, when the
  preset of that name becomes `dip`.
  - `reserved.names` keeps the eight words it had before this step: it is the list of **every** defined name (a
    motion, a shared identity, a sequence), checked by `assertName`, whose signature does not change.
  - `defineMotion` checks both, through `assertMotionName(name)` (exported: `assertName`, then the motion list, with
    the same message, `Motion name "hover" is reserved`). `defineShared` and `defineSequence` keep `assertName`.
  - Why: each of the fourteen words is reserved because a `data-motion-<trigger>` attribute, or the trigger's own
    name, already gives it a meaning where a motion name is read. A shared identity is read in `data-motion-shared`
    and a sequence is not yet named by a trigger: `defineShared('view')`, `defineShared('layout')` and a sequence
    called `loop` or `change` collide with nothing, and refusing them would break names for no gain. When step 6/8
    designs how a trigger names a sequence, that step decides whether sequence names take the motion list.
- `MotionRegistry` gains `grow` and `dip`.

Dated 2026-12-07 (the pause ruling): the loop verb no longer takes `pause` or `reason` at all; the validator refuses them as `unknown_field`. The line above is the step 3 decision, kept as it was.

#### The reader

```ts
/** The spatial properties (the model, §3.1.3), in CSS names; an unknown property is "effects". */
const SPATIAL_PROPERTIES: ReadonlySet<string>;
/** A channel: a CSS property name (kebab-case), or one of 'x', 'y', 'scaleX', 'scaleY'. */
type Channel = string;
/** The frames of a motion, as a list, shorthands kept. Throws on an empty list. */
function readKeyframes(
  keyframes: StyleKeyframe | readonly StyleKeyframe[],
): readonly StyleKeyframe[];
/** The channels a set of frames writes. */
function channelsOf(frames: readonly StyleKeyframe[]): ReadonlySet<Channel>;
/** WAAPI keyframes for the given channels only. */
function toWaapiKeyframes(
  frames: readonly StyleKeyframe[],
  channels: ReadonlySet<Channel>,
  base: AxisBase,
): Keyframe[];
/** The two axes of translate and of scale as the element shows them now, percentages kept. */
interface AxisBase {
  readonly x: string;
  readonly y: string;
  readonly scaleX: number;
  readonly scaleY: number;
}
function readAxisBase(element: MotionElement): AxisBase;
```

- Channels: `x` and `y` are the two channels of `translate`; `scaleX` and `scaleY` those of `scale`; the
  shorthand `scale` and the CSS properties `translate` and `scale` written whole claim both; `rotate` writes the
  `rotate` property; everything else is one channel per property (the model, §3.5).
- A number keeps today's unit: px for `x` and `y`, degrees for `rotate`; a string is taken as written.
- **The axis a motion does not name keeps the value it has; it is never set to 0** (review 12, B1). `x` and `y` write
  `translate: <x> <y>` and the scales write `scale: <sx> <sy>`, and the missing axis is taken from `AxisBase`: the
  computed `translate` and `scale` of the element, read once when the claim's animation is created, in the read that
  already gives the transition its start (§3.4). The computed `translate` keeps its percentages (§4.1, fact 4), so an
  element centred by `translate: -50% 0` and hovered on `y` keeps its `-50%` in every keyframe and in the hold;
  `none` reads as `0px` and `1`; a third value (z) is carried as it is.
  - Why it matters: Tailwind 4 writes its translate utilities on the `translate` property
    (`translate: var(--tw-translate-x) var(--tw-translate-y)`), and the core's own styles centre that way
    (`-translate-x-1/2 -translate-y-1/2` in `switch.style.ts`) [Doc: review 12, from `node_modules/tailwindcss` 4.3.3].
    `frameToKeyframe`'s rule of today (a missing axis is 0) [Doc: `providers/waapi.ts`] would undo the centring for as
    long as a hover holds.
  - **When the base is read: when the claim's first animation is created, not when the claim is recorded** [Design;
    Task 19/35]. For a claim that starts shown, the two are one instant. A claim that starts covered creates
    nothing, so it has no base yet: it reads it when it arrives, in the task of the hand-back, after the animation
    of the claim that stops is cancelled and before its own is created. A base read while another claim still moved
    the property (an entry half-way) would keep that moment for as long as the state holds; read at the arrival, it
    is what the element shows once the other is gone: rest, a kept frame, or what runs under.
  - The cost, accepted: the missing axis is the value read when the claim's animation was created. A breakpoint that changes the rest
    of that axis while a state holds is seen when the hold ends. A return to rest is not concerned: its end keyframe is
    left out (§3.4).
  - It is the same read the per-axis split will use at step 4/8 (§4.2): one function, `readAxisBase`.
- `frameToKeyframe`, `paintFrame` and `waapiKeyframe` are not touched: the old path and `animateStyle` keep their
  reading until the steps that merge them (4/8 for `animateStyle`, the end of 5/8 for the old path).

#### Reading a motion

`readMotion` is what `attach` reads a source with. Its result says explicitly when there is nothing to play [Design;
review of task 5/35]:

```ts
/** The frames of a motion: at least one, each with at least one property. */
type MotionFrames = readonly [StyleKeyframe, ...StyleKeyframe[]];

/** A motion as the new model reads it. */
interface MotionReading {
  readonly name?: string;
  readonly key: string;
  readonly frames: MotionFrames;
  readonly timing?: SpringRef | CurveTiming;
  readonly delay: number;
  readonly reduced?: ReducedForm;
}
/** A defined motion that the new model cannot play. */
interface UnreadMotion {
  readonly name?: string;
  readonly key: string;
  readonly frames: null;
  /** 'no-keyframes': a layout motion. 'empty-keyframe': a keyframe holds nothing once draw and along are skipped. */
  readonly reason: 'no-keyframes' | 'empty-keyframe';
}
/** undefined: a name that is not defined yet. */
function readMotion(
  source: MotionSource,
  development?: boolean,
): MotionReading | UnreadMotion | undefined;
```

- **The invariant of `MotionReading.frames` is in its type**: never an empty list, never a keyframe without a property
  (`offset` alone is not a property). `readKeyframes` returns `MotionFrames` (it already throws on an empty list).
- **A legacy motion is read whole or not at all.** `draw` and `along` are skipped (above). If every keyframe still
  has a property, the motion is read without them and the skip is reported once, as today. If **any** keyframe is left
  with none, the motion is an `UnreadMotion` (`'empty-keyframe'`): the emptied keyframes are not dropped, because a
  list that loses a keyframe is another motion (`[{ opacity: 0 }, { draw: 1 }]` would become "to opacity 0"). A layout
  motion, which has no keyframes, is an `UnreadMotion` (`'no-keyframes'`), not a reading with an empty list.
- **Who handles it.** `attach` is the only caller of `readMotion`, and the only place that sees an `UnreadMotion`:
  the trigger that names it attaches nothing (as for a name that is never defined: no claim, no event, no mark, the
  other triggers of the attachment unaffected), `Attachment.play` returns a settled handle, and development reports it
  once per element and trigger:
  `[@udixio/motion] "reflow" gives presence nothing to play: it has no keyframes.` or
  `… nothing to play: a keyframe holds only draw or along, which are not read before step 4/8.`
- **The player and the registry never see one.** `playPlan`, `hold`, `play` and `drive` take frames that satisfy the
  invariant as a precondition; under the development checks they throw a `TypeError` for an empty list or a keyframe
  without a property, and they have no silent path for it.

#### The default timing and the scale

- Without `timing`: a spatial property takes the spatial spring and an effects property the effects spring, at the
  speed of the contract: `spring.default.*` for an event, `spring.fast.*` for a state; every property of an exit
  takes `spring.default.effects`; the `scroll` driver takes none (the model, §3.1.3). One play is therefore one or
  two WAAPI animations, grouped by timing as `planGroups` groups them today [Doc: `play.ts`], under one handle
  (`composeHandles`).
- The timing is resolved to a duration and an easing by `resolveWaapiTiming`, which moves from `play.ts` to
  `timing-plan.ts` (`play.ts` re-exports it): it is the one thing of `play.ts` the new player needs.
- **The scale** is read by a new function, `timeScaleIn(style)`: 0 and above, no upper bound; a negative value is 0, an
  absent or non-numeric one is 1. It multiplies the duration and the `delay`. No distance is touched. At 0 the play
  takes its reduced form. `motionScaleIn` (bounded to 1) stays for the old path until gate 3/3 (§5.3).

### 3.2 The three contracts and the registry of triggers

```ts
interface EventTrigger<O = unknown> {
  readonly contract: 'event';
  watch(element: MotionElement, fire: () => void, options: O): () => void;
}
interface StateTrigger<O = unknown> {
  readonly contract: 'state';
  watch(
    element: MotionElement,
    set: (active: boolean) => void,
    options: O,
  ): () => void;
}
interface DriverTrigger<O = unknown> {
  readonly contract: 'driver';
  timeline?(element: MotionElement, options: O): AnimationTimeline | null;
  watch(
    element: MotionElement,
    set: (progress: number) => void,
    options: O,
  ): () => void;
}
type Trigger = EventTrigger | StateTrigger | DriverTrigger;

function defineTrigger<N extends string>(name: N, trigger: Trigger): N;
function resolveTrigger(name: string): Trigger | undefined;
function onTriggerDefined(listener: (name: string) => void): () => void;
/** The built-in triggers, `manual` included, with their contract, level, options and default reduced form. */
const BUILT_IN_FACTS: Readonly<Record<BuiltInTrigger | 'manual', TriggerFacts>>;
```

| Trigger                    | Contract         | Level                      | Options in the slice                                                    | Default reduced form                     | Module    |
| -------------------------- | ---------------- | -------------------------- | ----------------------------------------------------------------------- | ---------------------------------------- | --------- |
| `presence`                 | event, two slots | 9                          | `enter`, `exit` (a motion or `'none'`), `enterOnAttach`, `restoreFocus` | `fade`                                   | core      |
| `hover`                    | state            | 5                          | none                                                                    | `end`                                    | `states`  |
| `press`                    | state            | 7                          | none                                                                    | `end`                                    | `states`  |
| `scroll`                   | driver           | 3                          | `track`, `container`, `range`, `axis`                                   | `none`                                   | `drivers` |
| manual (`Attachment.play`) | event            | 8                          | `atEnd` (`keep` by default)                                             | `end`                                    | core      |
| a defined trigger          | its own          | event 8, state 4, driver 3 | its own                                                                 | event `none`, state `end`, driver `none` | the app's |

- **The registry of triggers** is a map on `globalThis` under a `Symbol.for` key, as the definitions of motions are
  [Doc: `define-motion.ts`], so that every copy of the package shares it. The built-in names are not in it: `attach`
  resolves them through the loaders. `defineTrigger` throws on a name that is not kebab-case, that is taken, or that is
  reserved (the model's §3.2 list, plus the prefix `axis-`, §4).
- **A defined state** sits at level 4, with the app states, ordered among them by the order of attachment; a defined
  event at level 8; a defined driver at level 3 [Design: the model gives the levels of the built-in triggers only].
- **`hover`**: `pointerenter` and `pointerleave`, ignoring a pointer whose `pointerType` is `touch`; its first
  `set` gives `element.matches(':hover')`.
- **`press`**: a thin state on `press(element, onStart)`: `set(true)` at the start, `set(false)` in the callback
  the start returns. On an SVG element only the pointer part applies: `press` of `packages/motion` takes a third
  parameter, `{ keyboard?: boolean }`, true by default (core's copy is untouched until step 5/8, where it takes this
  one), and the trigger passes `keyboard: isHtmlElement(element)`.
- **A built-in trigger is a trigger, bound by the one binder of its contract** [Design; the stop of Task 16/35].
  `hover` and `press` are `StateTrigger`s, `scroll` is a `DriverTrigger`, and their entries register those objects:
  `registerBuiltInTrigger(name, trigger)` takes a `StateTrigger` or a `DriverTrigger`, no longer a binder. The
  engine binds them with the binder it already has for a defined trigger of that contract (`attachment.ts`), which
  gains what was missing for every state and every driver, defined or built in:
  - the level: `CLAIM_LEVELS[name]` for `hover` and `press` (and `focus` at step 4/8), `CLAIM_LEVELS.state` with its
    rank otherwise;
  - the reduced path of §3.8: a state follows the reduced form (default `end`: held and given back at once, the
    partition passed as `atOnce`), a driver follows it too (default `none`: no animation, started at the current
    progress when the policy turns back), and both follow the policy while attached.
  - Only the presence keeps a binder of its own (`registerPresenceTrigger`), because it reads the presence runtime.
- **A driver may give the range of its timeline** [Design; Task 18/35]. A native timeline played without a range
  covers its default range only, so the scroll driver could be native for `cover` and `scroll` alone. The contract
  gains one optional hook, `DriverTrigger.range?(element, options): readonly [start: string, end: string] | undefined`,
  read with `timeline`, and `ClaimRegistry.drive` a fourth, optional parameter that it passes as `rangeStart` and
  `rangeEnd` of the animation. Without a timeline the range is not read: the trigger's `watch` gives the progress.
  The scroll driver is then native wherever the engine has the timeline, for every range of §3.3 and for a
  container, which is what §3.2 says; native and the JavaScript measure agree within 1 px on the six view ranges
  [Test: Task 18/35].
- **A reserved `view` kind refuses `scroll`** (§3.3, "A reservation"): `RESERVED_KINDS` maps `scroll` to `view`, as
  it maps `presence` to `presence`. It was left out while no trigger could test it.
- **One measure of the document's scroll, and it costs the core nothing new** [Design; Task 18/35].
  `scroll-progress.ts` holds only what `value-binding.ts` had and both now use (the progress of the document), moved
  as it is. Everything the driver adds (the ranges, the tracks, a container, the element's measure) is in the
  `drivers` entry (`triggers/scroll.ts`, or a module only it imports), so that no byte of it reaches whatever
  imports `value-binding.ts`. A second copy of the document's measure is not written. The check: the `core` and
  `value` lines after Task 18/35 are what they were before it, within a few bytes.
  - This stays in the engine: a state or a driver that a page defines must have it without loading `states` or
    `drivers`, whose entries hold only what watches (the pointer, the keyboard, the scroll position).
- **`scroll`**: `track: 'element'` (default) or `'container'`; `container` an element (default the nearest
  scroller, else the document); `range`, which depends on `track` (below);
  `axis` `'block'` (default) or `'inline'`. The old tokens `cross` and `enter` are not accepted here: they
  belong to the old spec (`rangeOf` in `scroll.ts`, untouched).
  - **The ranges, by track** [Design; plan question 5]:

    | `track`       | `range` accepted                                                                                                                                                                                    | Default    |
    | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
    | `'element'`   | One of the six view range names (`cover`, `contain`, `entry`, `exit`, `entry-crossing`, `exit-crossing`), or a pair of offsets, each a name with a percentage (`'entry 0%'`)                        | `'cover'`  |
    | `'container'` | `'scroll'` (the whole scroll of the container), or a pair of offsets along that scroll, each a percentage or a length, bare or after the word `scroll` (`['0%', '50%']`, `['scroll 10%', '400px']`) | `'scroll'` |

    A container's scroll has no view ranges: the six view names say where a subject is in the view, and there is no
    subject. A view name given with `track: 'container'`, and `'scroll'` given with `track: 'element'`, is a type
    error; from HTML, where nothing is typed, it is reported once in development and the track's default is used. MDN's
    `animation-range` page gives the forms (`normal`, a `<length-percentage>`, a range name, a name with a
    `<length-percentage>`; a bare percentage is "relative to the entire timeline") and does not say which apply to a
    scroll timeline [Doc]; that a `ScrollTimeline` takes bare offsets in the three engines is checked by case S3
    [Test], and the JavaScript implementation computes the same offsets itself.

  - `timeline()` returns a `ViewTimeline` (`track: 'element'`) or a `ScrollTimeline` (`'container'`) where the
    browser has them, else `null`; then `watch()` measures with `scroll-progress.ts`, on scroll and resize events
    throttled to one read per frame, and the player seeks a paused animation (`currentTime = progress * duration`).
  - Both give the same progress for the same scroll position, within one pixel of travel [Test].
  - The motion's `timing` and `delay` are ignored; the animation is `linear`, `fill: 'both'`.

### 3.3 `attach`

```ts
type Of<O> = MotionSource | ({ motion: MotionSource } & O);

interface Triggers {
  presence?:
    | MotionSource
    | ({
        enter?: MotionSource;
        exit?: MotionSource | 'none';
      } & PresenceOptions);
  hover?: Of<{}>;
  press?: Of<{}>;
  scroll?: Of<ScrollOptions>;
  /** Triggers defined with defineTrigger, by name. */
  triggers?: Readonly<Record<string, Of<Record<string, unknown>>>>;
}
interface PresenceOptions {
  /** Whether attaching a present element plays its entry. Default: §3.7. */
  enterOnAttach?: boolean;
  restoreFocus?: Element | (() => Element | null | undefined);
}
type ViewRangeName =
  'cover' | 'contain' | 'entry' | 'exit' | 'entry-crossing' | 'exit-crossing';
type ScrollOptions = ScrollCommon &
  (
    | { track?: 'element'; range?: ViewRangeName | readonly [string, string] }
    | { track: 'container'; range?: 'scroll' | readonly [string, string] }
  );
interface ScrollCommon {
  container?: Element;
  axis?: 'block' | 'inline';
}
interface Live {
  present?: boolean;
}
type Attached = Triggers & Live;
interface AttachOptions {
  development?: boolean;
  boxless?: boolean;
}

function attach(
  element: MotionElement,
  what: Attached,
  options?: AttachOptions,
): Attachment;
function getBinding(element: Element, trigger: string): Binding | undefined;

interface Attachment {
  /** New values: a trigger whose value changed (by content) is attached again; the others are kept. */
  update(what: Attached): void;
  /** Show or hide the element; resolves when the entry or the exit has ended. Never rejects. */
  setPresent(present: boolean): Promise<'finished' | 'cancelled'>;
  /** Play a motion now, as an event of level 8. */
  play(
    what: MotionSource,
    options?: { atEnd?: 'release' | 'keep' },
  ): MotionHandle;
  binding(trigger: string): Binding | undefined;
  detach(): void;
}
interface Binding {
  readonly trigger: string;
  readonly contract: 'event' | 'state' | 'driver';
  /** The handle of what plays or played last; null before the first play, and always for a driver. */
  readonly handle: MotionHandle | null;
  /** A state: whether it is active. A presence: whether the element is present. A driver: true. */
  readonly active: boolean;
  detach(): void;
}
```

- **An element may carry several attachments, one per caller** (the scanner's, an adapter's, a script's). Each owns the
  triggers it was given and detaches only those. **A trigger name is held once per element**: an `attach` or an
  `update` that names a trigger another attachment already holds on the element does not attach that trigger, and
  development reports it once, naming it; the first holder keeps it. So `attach(el, { hover })` on an element the scanner
  attached with a presence adds the hover and leaves the presence alone. `getBinding(element, trigger)` looks through
  every attachment of the element. All attachments of an element share one registry of claims (§3.4).
- **A name that is not defined yet** waits (`onMotionDefined`) without touching the element, and its trigger is
  attached when the name is defined; a presence then attaches without an entry, as `deferMotion` does [Doc:
  `bind.ts`]. A `setPresent(false)` asked meanwhile is applied then.
- **A built-in trigger whose module is not loaded** (`hover`, `press`, `scroll`) starts the load at `attach` and
  binds when it lands; a failed load leaves the element at rest and is reported in development. The element is never
  written before that.
- **`update(what)` takes the whole description of the attachment's triggers.** A trigger key that is absent from
  `what` is detached (its claims are handed back with their return; a presence that is removed plays no exit: it is
  not the element that leaves). A key that is there and unchanged is kept as it is: nothing is cancelled, nothing
  replays. `present` is the one field that is kept when it is absent; only a change of it calls `setPresent`. This is
  what an adapter needs, which passes a complete object at each render.
- **How a value is compared**, and what a change does:
  - a motion: a name by the string, a reference by its name, an inline spec by its content key. A change attaches that
    trigger again;
  - an option that is data (a string, a number, a boolean, a range pair): by content. A change attaches that trigger
    again;
  - an option that is an element (`container`, an element given as `restoreFocus`): by identity. A different element
    attaches that trigger again; the same element, from a ref that is stable across renders, does nothing;
  - **an option that is a function (`restoreFocus={() => …}`, a function option of a defined trigger) is never
    compared.** The attachment keeps the latest one in a slot and reads the slot when the option is used (when the exit
    starts). A new function at each render neither attaches the presence again nor touches a play in progress.
- **`Attachment.binding(trigger)` is undefined until that trigger is bound** [Design; Task 25/35]: until the engine
  has landed, until the trigger's own entry has (`states` for `hover` and `press`, `drivers` for `scroll`), until a
  defined trigger and the motion's name are defined. There is no pending binding: an object that stands for
  something not there yet would have to answer `handle` and `active` with values that mean nothing. The TSDoc says
  "once its trigger is bound, which may be after its entry has loaded", in the core and in React.
- **`detach`** cancels every play, removes every claim and cancels every hold the attachment left (kept frames
  included: nothing inline, no animation), removes `data-motion-phase` and the `inert` it set, and stops every watcher.
- **Two questions about an element, two functions, two names** [Design; Task 23/35 and its naming conflict].
  - **What was attached**: `attachmentsOf(element): readonly Attachment[]`, the facade's, in the core and exported
    from the main entry (it is, and it stays: the export removed in `b3875a3b` is restored). It answers before the
    engine has landed, and it is what `revert` uses: it calls `detach()` on each, which removes the watchers and
    the listeners and forgets the claims (§3.4).
  - **What an attachment names**: `triggerNamesOf(attachment): readonly string[]`, the facade's too, in the core
    and exported from the main entry [Design; §6.6]: the trigger names of its description as it stands after the
    last `update`, the built-in ones first in the order of the core's list of built-in names, then the defined ones
    in key order; empty once it is detached. It is what was asked, and it answers before the engine has landed.
  - **What is bound**: `attachedViewsOf(element): readonly AttachedView[]`, the engine's (also on `EngineApi`),
    one entry per attachment the engine has bound. It is the engine's function under a name of its own: the main
    entry exports no value of the engine, and one name for two functions is two concepts hidden as one.

    ```ts
    interface AttachedView {
      /** The attachment this is the view of, as `attachmentsOf` gives it. */
      readonly attachment: Attachment;
      /** The triggers it names, built in or defined, in the order of its description. */
      readonly triggers: readonly string[];
      /** The element that holds its claims: the element, or its box when it is boxless. */
      readonly box: MotionElement;
      /** The identity its claims carry (`ClaimView.owner`). */
      readonly owner: object;
    }
    ```

  - `Attachment` itself gains no member. **`inspect` lists every attachment that is made, bound or not** [Design;
    §6.6: it listed none before the engine had landed, which is when a page that does not move is inspected]. It
    walks `attachmentsOf(element)`. For an attachment the engine has bound (its view is in
    `attachedViewsOf(element)`): `bound: true`, the view's triggers (the names it holds), and the entries of
    `claimsOf(box).claims()` whose `owner` is the view's: its states, its plays, its manual plays and its kept
    frames. For one the engine has not bound (the engine has not landed, or its box is marked none):
    `bound: false`, `triggerNamesOf(attachment)` and no claim. `MotionInspectionAttachment` gains
    `bound: boolean`. The report stays plain data (the element as a path, the claims without their `owner`), so
    that it survives a JSON round trip as today's does. `revert` detaches them all, as before.
- **`boxless`** has today's meaning: the state (the mark, `inert`, the focus) stays on the element and the claims go
  to its box (`motionBox`) [Doc: `bind.ts`, `box.ts`]. A box marked `data-motion-box="none"` attaches nothing, with
  today's report.
- **A reservation.** `reserveMotion` keeps its signature by kind. Until step 5/8 the new triggers honour it this way: a
  reserved `presence` kind refuses the `presence` trigger, a reserved `view` kind refuses `scroll`, each with
  today's report naming the owner. `hover` and `press` are not refused by a kind; a component that animates the same
  property itself is reported by `checkSources` (the registry lists its plays in `running`, as `traceSources` does
  today).

### 3.4 The registry of claims

```ts
const CLAIM_LEVELS = {
  kept: 2,
  driver: 3,
  state: 4,
  hover: 5,
  focus: 6,
  press: 7,
  event: 8,
  presence: 9,
} as const;

interface ClaimSource {
  readonly level: number;
  /** The trigger, or 'legacy:<kind>'. */
  readonly name: string;
  /** The rank at this level, when the caller owns it (an app state: its index in `state`); else the order of starting. */
  readonly order?: number;
  /** Whose claim it is: an attachment, or a legacy binding. Compared by identity; `forget` removes what it left. */
  readonly owner?: object;
  /** The name of the motion, for the development reports only ('"nudge" under hover: …'); never compared. */
  readonly motion?: string;
}
interface ClaimView {
  readonly channel: Channel;
  readonly level: number;
  readonly source: string;
  /** Whether it is the one seen on the channel. */
  readonly top: boolean;
  /** Whose claim it is (`ClaimSource.owner`): what `inspect` sorts the claims of an element by. */
  readonly owner?: object;
}
interface HeldClaim {
  readonly handle: MotionHandle;
  /** Stop holding: hands each channel back, and returns the handle of the return. */
  release(): MotionHandle;
}
interface PlayedClaim {
  readonly handle: MotionHandle;
}
interface DrivenClaim {
  seek(progress: number): void;
  stop(): void;
}
interface ClaimRegistry {
  /** State contract: go to the last frame on every channel it is the top of, and hold it. */
  hold(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    plan: TimingPlan,
  ): HeldClaim;
  /** Event contract: play the frames, then end as atEnd says ('hold' is the exit of a presence). */
  play(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    plan: TimingPlan,
    atEnd: 'release' | 'keep' | 'hold',
  ): PlayedClaim;
  /** Driver contract: an animation on a timeline, or paused and sought. */
  drive(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    timeline: AnimationTimeline | null,
  ): DrivenClaim;
  /** A claim that something else animates: a legacy binding (§5). Returns its release. */
  external(
    source: ClaimSource,
    channels: Iterable<Channel>,
    animations?: () => readonly Animation[],
  ): () => void;
  /** Finish at once every transition that runs on the given channels (the layout engine calls it, §3.9). */
  settle(channels: Iterable<Channel>): void;
  claims(): readonly ClaimView[];
  /** Cancel every claim of an owner and remove the kept frames it left: what `detach` and `revert` call. */
  forget(owner: object): void;
}

function claimsOf(element: MotionElement): ClaimRegistry;
```

The order of two claims is their level, then their rank at that level, then the later started [Design; review of
task 8/35]. The rank is `ClaimSource.order` when the source gives one, and is otherwise the order in which the claim
started. It is part of the source, beside the level, because it says where a claim stands and not how it plays.

- **Level 4 always gives it**: the states trigger passes the index of the name in `state` (the model, §3.5: "a later
  name is above"), so two app states are ordered by the list, whichever became active first.
- **The other levels never give it**: level 8 is "the last started", and levels 5 to 7 and 9 hold one claim each per
  element. A level is one or the other; the two kinds of rank are not compared.
- `ClaimEntry` carries `level`, `order` and the start sequence; `compareClaims` reads them in that order.

**How a channel is shown.** Two representations and one invariant [Design; settled by gate 1/3, §4.4]:

**The registry never writes the element's `style` attribute.** Everything it shows is a WAAPI animation, so the
element's base style never changes and no CSS transition of the author can start. The inline hold of revision 2 is
dropped: in Firefox and WebKit, an inline value written when the animation ends replays the author's transition from
rest, in both orders, in the six variants of S 10/10 [Test: the spike report, §2 and §9.2].

1. **A transition** is a WAAPI animation with `fill: 'both'`. It always starts from the current computed value of its
   properties, read before anything is cancelled (as `carriedFrames` does [Doc: `animate.ts`]), unless it is an
   event's own first keyframe. The same read gives the `AxisBase` of §3.1. A finished transition keeps filling until
   its handle is cancelled.
2. **A hold** is an animation of the registry's own: one keyframe, zero duration, `fill: 'forwards'`, kept with
   `persist()` (a finished, filling animation that a later one overrides is removed otherwise, §4.1 fact 7). **One
   form for every value the registry leaves after an animation**:
   - a state's hold (levels 4 to 7);
   - the hold of a presence's exit (level 9, `atEnd: 'hold'`);
   - a kept frame (level 2, `atEnd: 'keep'`).

   Its keyframe is `toWaapiKeyframes` of the frame, with the `AxisBase` of the claim (read when its first animation
   was created, §3.1). It is created:
   - **when the transition to it finishes**: in the reaction to the transition's `finished`, the hold is created,
     then the transition is cancelled through its handle, in that order and in one task. The transition fills until
     then, so no frame shows anything else. The spike measured the hold as the transition's own animation kept
     [Test: report §9.2] and a zero-duration hold created above a driver [Test: S 5/10]; the swap of one for the
     other changes no computed value and no base style, and is checked by Task 8/35's hold test under
     `transition: scale 200ms` in the three engines **before Task 9/35 starts** [Test]. If an engine shows a frame
     off or a `CSSTransition` at the swap, the finished transition itself is kept as the hold (`persist()`, no
     swap), which is what the spike measured; nothing else of this section changes;
   - **at once**, with no transition before it, wherever a rule says "at once": the reduced path (§3.8), a state that
     changes while its element flies (§3.9), the hand-back at the end of an event that releases (below), an absent
     element at `attach`;
   - **again, in the same task, above an animation the registry cannot stop** when that animation is created again
     under it (a driver's module lands, the policy turns back, a legacy loop resumes).

   Costs, accepted and written in the docs (§8): one animation stays alive per held property, for as long as it is
   held (a kept frame: until it is replaced, removed by a `null` keyframe, or detached); an inline style the page
   writes on a held property is not seen while it is held.

   **Where the element cannot animate** (`Element.prototype.animate` is missing: jsdom, an old engine) there is no
   transition to replay either: the player writes the hold inline and removes it at the release, the rule of the old
   path [Doc: `play.ts`]. It is the environment's fallback, inside the player (`holdKeyframe`, §4.4), not a mode of
   the registry, and no browser test relies on it.

3. **What the registry does not write stays as its writer left it.** A legacy binding's end is inline
   (`restingFields`, §5.2) until the end of step 5/8. **The registry records nothing for it** (review of task 20/35):
   an inline value is the element's own style, so it is read with the rest wherever a base is read, and a hand-back
   to it is a return with its end keyframe left out, like a return to rest.

**One registry animation per property** [Design; gate 1/3]. The stack of WAAPI effects on a property follows the
order of creation ("the one created last overrides the other" [Doc: MDN, Using the Web Animations API]), not our
levels. So the registry never lets creation order decide: on one property it has **at most one animation of its own
that is seen, a transition or a hold**, above at most one animation that runs under it (a driver's, the registry's
own or a legacy one). Every other claim on the property is data: a level, a source and a frame.

- **One timing per property** [Design; confirmed after Task 19/35's fix]. A plan gives a timing per channel, and
  `translate` and `scale` have two channels each. Until step 4/8 (`timingBy`, with the split) a property is one
  animation, so it has one timing: that of the claim that animates it, on the channels that claim names. The axis it
  does not name has no timing of its own and never brings one from another claim's plan: a return or an arrival
  gives each property the timing of the first plan that plays one of its channels, and creates one animation for it.
  Two animations on one property are the fault this rule excludes, whatever their keyframes.
- A claim that starts on a property whose top is higher **creates no animation for that property**; it records its
  frame. Its animation is built with its uncovered channels only (`toWaapiKeyframes` takes the channels). A covered
  state dispatches its events at once, with nothing to wait for.
- **Until step 4/8 the unit of covering is the property, not the axis** (§4.2): a claim on `x` under a higher claim on
  `y` is covered, as if both claimed `translate` whole.
- **What a claim that starts above another does to what is under it**, by what is under it (review 12, I1; gate 1/3):
  - **a lower state whose transition is still running** (the press starts 50 ms into the hover's transition): the
    registry reads the current value, **stops that transition** (it is cancelled, and its `motion-end` is dispatched
    with `cancelled`) and records the lower state as covered, with its frame. The higher claim animates from the value
    read;
  - **a lower state that holds, or a kept frame**: the same, on its hold. The registry reads the current value,
    creates the higher claim's animation from it, then **cancels the lower hold animation**, in one task, and keeps
    the lower frame as data: the state is covered, the kept frame stays recorded. No event is dispatched for it: the
    state has not stopped;
  - **a lower event, or an earlier one at level 8, that is still playing** (a manual play under an exit; a play
    under a later play): it is cancelled the same way, its handle settles `'cancelled'` for those properties (see
    "The outcome of a handle" below), and **its `atEnd` is applied as data**: with `keep`, the properties of its last
    keyframe are recorded as kept frames, and no hold is created for them under the claim that covers them. It is
    one rule for both levels [Design; review of task 9/35]: a play that the registry's arbitration stops has not
    withdrawn what it asked for (to end at that keyframe and stay), so a `release` play that interrupts
    `play({ x: 100 })` gives the channel back to 100. Only its caller withdraws it: `handle.cancel()` and `detach`
    keep nothing;
  - **a driver, or a legacy binding's animation**: it cannot be stopped and keeps running, hidden. The claim's
    transition and its hold are created after it, and the hold again above it each time it is created again.
- **A claim the registry does not animate cancels nothing.** A legacy play that starts above a hold (an emphasis at
  level 8 over a hovered card, §5.1), and a layout flight, which holds no claim (§3.9), are created by code the
  registry does not own, at an instant it does not choose: cancelling the hold first would let that code read rest as
  its start. The hold stays under them, persisted, and is seen again in the frame where they are cancelled (case X2).
  If the state stops meanwhile, its hold is cancelled with no return: it is not the top.
- **Hand-back.** When the top claim of a property stops, the registry cancels its hold or its animation and, in the
  same task, shows what is under it:
  - **a state that stops** returns with a transition, on its own timing:
    - to a covered state's frame or to a kept frame of the registry: from the current value to that value, then the
      hold;
    - to something that runs (a driver, a legacy animation) or to rest (a legacy inline value included): a transition
      **whose end keyframe is left out** (one keyframe, `offset: 0`, holding the current value), so that the browser
      takes the underlying, live value at each frame: "you can specify the offset to indicate where the provided
      keyframe should be placed" and "the start and/or end states can be filled in" [Doc: MDN, `Element.animate()`].
      When it ends nothing is left: no hold, no inline value, no animation;
  - **an event that ends with `release`, and a driver that stops**, return with no animation (the model, §3.5; a
    driver has no timing of its own to return with): a covered state's frame or a kept frame under it is held again
    **at once**, in that task; over something that runs or over rest, nothing is created;
  - a claim that is not the top stops with nothing to show: its record is removed.
- **Rest.** Whatever the stylesheet gives: a class, a breakpoint, a `:hover` rule. The registry never reads it to write
  it back.
- **The live end in Firefox** [Test: the spike report, §9.1; ruling 1/3 of §4.4]. The three engines follow an
  animation under a live end at once. Firefox follows a rest that the **stylesheet** changes during a return two
  frames late (about 33 ms at 60 Hz); only a change in the last two frames of a return shows as a step at its end.
  It is counted as a pass, with no fallback: aiming at the rest read when the return starts would ignore the change for
  the whole return, in every engine.

**What is not the registry's, and the order of creation** [Design; review of task 10/35]. Five rules complete "a
claim the registry does not animate cancels nothing":

- **A state shown before it was covered is held again at once; a state that has never been shown arrives with its
  transition.** At the end of an event, at the release of an external claim and when a driver stops, a covered state
  that held before it was covered gets its hold back at once (it was there; case X2, where the hold never left). A
  state that started while it was covered has not arrived yet: it goes from the current value to its frame with its
  own transition, then holds (cases C1 and X3: "then to 8, no jump"). A kept frame is always held again at once.
  This replaces "held again at once" for every covered state in the hand-back above.
- **A state's transition that ends under a higher external animation is not swapped.** The hold of §3.4, created
  then, would be created after that animation and hide it. The finished transition is kept as the hold (it fills)
  until the external claim is released, and is swapped then. For this, the animations of a state's transition are
  persisted when they are created (`playPlan`, and the contract of a `StateTween`): an animation that finishes under
  a later one is removed by the browser otherwise (§4.1, fact 7).
- **When an animation under a claim is created again** (a driver, a legacy scrub or loop), a hold above it is created
  again above it, and **a transition that still runs above it is settled in that task**: its hold is created above,
  at its frame. A step is possible there; it happens when a module lands or the policy turns back, and it is
  preferred to a transition that runs hidden and appears at its end.
- **`settle` finishes the transitions of states and their returns, and nothing else.** An event (an entry, an exit,
  a manual play) keeps playing and its `atEnd` is not applied early: the layout engine settles where a state is
  going, it does not skip an entrance. A flight planned during an event composes with it as it does with a legacy
  entry today.
- **One external claim per life of an animation.** Whoever animates outside the registry claims in the task where
  its animation is created, after creating it, and releases in the task where it cancels it; an animation created
  again is a release, then a claim. That is how the registry learns it must create its holds again above: the
  bridge has no other notification, and needs none. An external claim given no animations (`registry.external`
  used alone) covers by its level only.
- **A claim that starts under a shown hold reads its base without it.** A driver that starts while a state holds
  the property: the hold is cancelled, the base is read (rest, or a kept frame), the driver's animation is created,
  and the hold is created again above it, in one task. The held value never enters the driver's unnamed axis.

**`atEnd`** (the model, §3.5), in the slice:

| Play              | At its end                                                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `presence` enter  | `release`: the animation is cancelled and nothing is left of it; a covered state or a kept frame under it is held again at once. If its last keyframe differs from what is under it, the channel jumps; development reports it once per element with the model's message. |
| `presence` exit   | `hold`: the last keyframe stays as a hold, the presence's own claim (level 9), until the element is hidden or removed or enters again; then every hold it left is cancelled.                                                                                              |
| `Attachment.play` | `keep` by default: the last keyframe becomes the kept frame of each of its channels (level 2), a hold like any other, with nothing inline; a `null` value keeps nothing. `release` on request.                                                                            |
| A legacy binding  | §5.2.                                                                                                                                                                                                                                                                     |

A kept frame is replaced by a new keep on the channel, survives a `release`, and is removed by `detach`.

**What is held is the last keyframe, alone** [Design; review of task 8/35]. It is the model's definition of a frame
("the last keyframe of the motion given to the state"), and it is the rule for the three holds: a state's, the exit's
and a kept frame. A value is never gathered from an earlier keyframe.

**Kept frames are data per channel; the hold is built per property** [Design; review of task 9/35]. The model
replaces a kept frame per channel (§3.5), and one hold animation per property stays the rule (§4.2). So:

- **The kept data of a play is what its last keyframe names, and nothing else.** A play of `{ x: 100 }` records
  `x`; the `y` its keyframes carried from the `AxisBase` is how the play was shown, never what it kept. A kept
  `y: 20` under it stays 20, whatever was shown over it while the play ran.
- **An axis that a frame does not name is resolved each time a hold or a return's target is built**, never stored:
  from the kept frame of that channel when there is one; else from the `AxisBase` that the claim being shown, or
  the claim that stops, read when its first animation was created (which is what was under it; §3.1). So a hover on `y` shown again above a
  kept `x: 100` holds `100px <its y>`, and its return aims at `100px 20px` when `y: 20` is kept.
- **A `null` in the last keyframe of a `keep` play removes the kept frame of that channel** at the play's end (the
  model, §3.5), and only that channel: `[{ x: 100 }, { x: null }]` plays `x` to the underlying value and leaves a
  kept `y` alone. A play whose only mention of a channel is `null` animates nothing on it and removes its kept
  frame at once. Where that kept frame was shown, its hold is built again without the channel, or cancelled when
  nothing is left of it, with no transition. `channelsOf` keeps ignoring `null` (it lists what a play animates);
  the registry reads the removals from the last keyframe. Owner: the registry rule is Task 9/35's fix round;
  Task 13/35 tests it through `Attachment.play`; `animateStyle` reaches the same rule at step 4/8.
- **Removing a kept frame rebuilds what was built on it** [Design; Task 9/35 fix round]. A claim's `AxisBase` may
  hold a value that came from a kept frame (B keeps `x: 100` while a kept `y: 20` shows: its base reads `y` 20). So
  when the kept frame of a channel goes (`forget`, a `null`, `detach`), in the same task and with no transition:
  the registry cancels its own hold on that property, reads the computed value of the property (now rest, or what
  runs under), replaces that axis in the stored base of every claim on the property, shown or covered, and builds
  the shown hold again, the unnamed axes resolved as above (a kept frame that remains, else the new base). After
  `forget(A)`, `y` is at rest and `x` stays 100. A transition that runs on the property is left to finish; the hold
  built at its end uses the new base. A kept frame that is replaced, not removed, needs none of this: the axis is
  read from the new one.
- **A kept frame belongs to the owner of the play that kept it** (`ClaimSource.owner`): an attachment. A later keep
  on the channel by another owner takes it over. `forget(owner)` cancels the owner's claims by `handle.cancel()` and
  removes the kept frames it owns; `detach` calls it, and `revert` detaches (§3.3). A legacy binding owns no kept
  frame: what it leaves is inline and is not recorded (§5.2). The trigger's name stays what `ClaimView.source`
  shows.

**An event's keyframes are completed against what is under it** [Design; review of task 9/35]. An event that covers
a hold cancels it (one registry animation per property), so the "underlying value" WAAPI gives a keyframe that leaves
a property out is rest, not the covered frame. The registry therefore never leaves that to the browser where it
knows better. When an event's animation is created, for each property it animates:

- a property its **first** keyframe leaves out starts from the current computed value, read before the hold under it
  is cancelled;
- a property its **last** keyframe leaves out ends on the frame under it (a covered state's frame or a kept frame,
  resolved as above), written in that keyframe; over rest or over something that runs it stays left out, the live
  end.
- So the hand-back at an event's end (held again at once) never moves such a property: an exit whose last keyframe
  names `opacity` only, above a kept `x: 100`, keeps `x` at 100 throughout and after. A property the last keyframe
  does name still jumps if it differs from what is under it, with the model's report.
- Not followed: what is under changing while the event plays (a state that stops under it). The event ends on the
  value completed at its start, and the channel then shows what is under at once.

**The outcome of a handle** [Design; review of task 9/35]. A handle settles once, when nothing of its claim is
running any more: `'cancelled'` when every property was stopped before its end (covered, cancelled or forgotten),
`'finished'` when at least one played to its end. A partial cover does not settle it: the other properties play on,
their `atEnd` lands, and the covered ones had theirs applied as data when they were covered. The `motion-end` a
trigger dispatches takes the same outcome.

- **A state claims and animates the properties of its last keyframe only.** Its transition goes from the current
  value to that keyframe (point 1); the earlier keyframes of a motion given to a state are not played and claim
  nothing. So `[{ x: 0, opacity: 0 }, { x: 10 }]` under `hover` moves `x` to 10 and never touches the opacity: there
  is nothing to drop back at the swap. Development reports once per motion and trigger when an earlier keyframe names
  a property the last one does not:
  `[@udixio/motion] "nudge" under hover: opacity is not in the last keyframe, so the state never shows it.`
- **An event plays every keyframe** and claims every property they name. At its end, `keep` and `hold` hold the
  properties of the last keyframe; a property that only an earlier keyframe names has ended on the underlying value,
  as WAAPI ends a property the last keyframe leaves out, so giving it back changes nothing on screen.
- Not chosen: holding the last value each property had across the keyframes. A first keyframe is where a motion
  comes from, and holding `opacity: 0` from it would hide the element for as long as the state lasts.

**`release()` and `handle.cancel()` are two different ends** [Design; review of task 8/35]:

- `HeldClaim.release()`: the state stops. The hand-back above, with its return.
- `handle.cancel()`, on a `HeldClaim` and on a `PlayedClaim`: **stop now, and leave nothing of this claim**. It is
  `release` with every channel of the claim at once: its transition or its hold is cancelled in the calling task and
  no return is created; a covered state's frame or a kept frame under it is held at once; over something that runs
  or over rest, nothing is created. `finished` resolves `'cancelled'`. A played claim's `atEnd` is not applied: a
  cancelled `keep` keeps nothing. `detach` and `revert` end every claim this way. They first remove the records of all the claims they end, then
  cancel the animations, so that no claim of the same attachment is shown again by another's cancel.
- **The other commands of a `HeldClaim`'s handle** act on its running transition only: `pause`, `play` and `seek`
  reach it while it runs, and do nothing once the hold exists or the handle has settled. `reverse` does nothing: a
  state goes back by `release()`. No command ever creates or restarts an animation the registry does not track.

**The registry's animations are cancelled by the registry** [Design; review of task 8/35]. `settle` (through
`settleClaims` of the bridge) is the only sanctioned way for other code of the package to end a transition; the
layout engine uses nothing else. What cancels one from outside (a page's script, a test, `document.getAnimations()`)
is not supported, but must not leave the registry wrong:

- **A cancel the registry did not ask for cancels the claim on that property**, by the path of `handle.cancel()`
  above: the record is removed for that property, what is under it is shown at once, and the development listing is
  updated. It is not created again: the registry does not fight for a property with whoever cancelled it. The
  trigger's later `release()` on that claim does nothing. `finished` resolves `'cancelled'` only if it had not
  settled: a held claim's handle settled `'finished'` when its transition ended, and stays so; what tells that the
  hold is gone is `claims()`.
- **A kept hold cancelled from outside takes every kept frame it showed**: both channels of the property, whoever
  owns them. Nothing is built again for the other channel.
- How it is seen: a transition, by its player handle settling `'cancelled'` when the registry has not asked; a hold,
  by the `cancel` event of its animation, through `holdKeyframe(element, keyframe, onLost?)`, whose own `cancel()`
  does not call `onLost`. A hold is persisted, so the `remove` event is not listened to.
- Development reports it once per element:
  `[@udixio/motion] an animation of hover was cancelled from outside the registry: its claim is cancelled.`

**The state tween is one replaceable function** (the model, §3.9):

```ts
/** How a state goes from where a property is to where it must be. */
type StateTween = (request: {
  element: MotionElement;
  /** WAAPI keyframes: the current values, then the target; or the current values alone, for a live end. */
  keyframes: Keyframe[];
  timing: SpringRef | CurveTiming;
  /** Milliseconds before it starts, as the motion writes them; the tween multiplies them by the scale, as its duration. */
  delay: number;
  scale: number;
  /** What the transition being replaced was doing, when it was a state tween: for a tween that carries velocity. */
  interrupted?: { handle: MotionHandle; timing: SpringRef | CurveTiming };
}) => MotionHandle;
function setStateTween(tween: StateTween): void;
```

The type and its slot are in the engine (`player.ts`). Amended after the stop of Task 16/35 [Design]:

- **Candidate A ships, and it is not a tween: it is the registry's own path.** With no tween installed, a state's
  transition and its return are played by `playPlan`, which is exactly A (the spring as a `linear()` easing through
  `resolveWaapiTiming`, from zero velocity). So no `springStateTween` is written, `state-tween.ts` is not created at
  this step, the `states` entry installs nothing, and `player.ts` exports nothing more for it. A second copy of the
  same path in another entry would be a duplicate concept and bytes for nothing.
- **The slot is for a tween that does something else**: candidates B and C of §9.2, which are fixture code in the
  examples folder (Task 29/35), each installed with `setStateTween` for its card, and not exported by the package.
  If the maintainer picks C at gate 2/3, it becomes `state-tween.ts` in the `states` entry, which installs it when it
  loads (Task 35/35, part 2/4); what it needs from `player.ts` is exported then, with its bytes on that entry's line.
- **The registry calls the tween when one is installed** (it did not: `setStateTween` changed nothing). For a
  state's start, for its return to a covered state or a kept frame, and for its return with the end keyframe left
  out, the registry calls `stateTween()` once per timing group of the plan, with that group's keyframes, timing and
  `delay`, the scale, and `interrupted` when the transition it replaces on that property came from a tween; it
  composes the handles into the claim's. An event never goes through it.
- **A tween may decline**: it returns `undefined` for a request it does not want, and the registry plays that
  transition by its own path, as if no tween were installed (§9.2).
- **What a tween is given when it interrupts** [Design; Task 29/35]. The registry reads the current values, cancels
  the transition it replaces, then calls the tween: `interrupted.handle` is therefore **already cancelled** when the
  tween reads it. `MotionHandle.currentTime` is "frozen once settled" [Doc: `contract.ts`], and a tween that wants
  the velocity of what it replaces depends on it: a cancelled WAAPI animation answers `null`, so a handle must
  keep the time it had when `cancel()` was called. `playPlan`'s handle is brought in line with that (it returned
  the animation's own value), and every `StateTween`, the fixture's and a future `state-tween.ts`, freezes its time
  and its velocity in `cancel()`.
- **What a tween owes the registry**: its animations fill both ways, are persisted, and are removed by its handle's
  `cancel()`, finished or not (the contract of `playPlan`, above). The hold at the end stays the registry's.
- **After gate 2/3** [Design; §9.2, "After gate 2/3"]: the maintainer picked C, and `state-tween.ts` is in the
  `states` entry. What the bullets above said of "no `springStateTween`" was true until then. Three things change
  in this contract: `setStateTween` takes a tween or `null` (the registry's own path, kept through the load of the
  `states` entry), and the entry gives its tween with `defaultStateTween`; a handle's `velocity` may carry
  `components`, per property, which a tween that interrupts and `settle` both read; `settle` returns the velocity
  each settled channel had (§3.9). A request with one keyframe is still a live end: the shipped tween plays it as
  an offset added to what is under, so that a rest that changes is followed.

### 3.5 Presence

- **Slots.** `presence: 'rise'` enters with `rise` and exits with it backwards; `{ enter, exit }` gives each its
  motion; `{ exit }` alone has no entry; `exit: 'none'` leaves at once.
- **Backwards** (the model, §3.3): the keyframes in the reverse order. In the slice a motion has neither `offset` nor a
  keyframe `easing`, so nothing else is defined here. Its timing is the motion's `timing` when it has one, else the
  exit default (effects springs). **It does not take the motion's `delay`** [Design; review of task 14/35]: a delay
  says when an entry starts, and an exit derived from it starts at once, since the element is `inert` from that
  instant and must not stay on screen waiting. An exit written apart keeps its own `delay`.
- **An exit written apart** plays its keyframes forwards, from the current values when it has one keyframe.
- **Enter**: `data-motion-phase="enter"`, `inert` released, the play at level 9 from its first keyframe (from the
  current values when it interrupts an exit), then `rest`.
- **Exit**: focus inside moves to `restoreFocus`; `data-motion-phase="exit"`; `inert` now, or once focus has left;
  the play; its last keyframe held. **What the order guarantees** [Design; review of task 14/35]: a `focus` or
  `focusout` handler that runs because the exit moved focus still reads the phase the element had; the phase is
  `exit` once that move has returned. Between the phase and `inert` no handler runs, so their order is not a
  contract: the trigger calls `holdInert` (which moves focus, then sets `inert` or waits for focus to leave), then
  writes the phase. `holdInert` is not split. All of this is today's behaviour of `createBinding` [Doc: `bind.ts`], moved to
  `presence-state.ts` and called by both.
- **During an exit the states are not evaluated**: `set(true)` of a hover or a press on an element whose phase is
  `exit` is recorded and creates nothing.
  - **It is a rule of the state contract, so it is the engine's state binder that applies it**, for `hover`, `press`
    and every defined state alike, and not each trigger [Design; Task 16/35]. A trigger only says what is true
    (`set`); it does not read the phase.
  - **"Recorded" means the state is not lost.** While the phase is `exit`, `set(true)` creates no claim and
    dispatches nothing; the binding remembers that the state is active, and `set(false)` forgets it. **When the
    phase is no longer `exit`, whoever changed it**, a binding that still remembers claims then. Under an entry it
    is covered and arrives with its own transition when the entry has ended (§3.4); with no presence left (the
    presence was removed during its exit, and the element is shown again) it claims at once, with its transition. A
    pointer that stayed over the element lifts it, with no second `pointerenter`.
  - **How the binder knows** [Design; review of group 4]. The phase has several writers: the new presence, its
    removal by `update` or `detach`, a legacy presence on the same element (§5.1), a presence someone registers in
    place of ours, the author. A call from our presence's `enter` covers one of them. So the binder that remembers a
    state **watches the mark itself**: a `MutationObserver` on that element, for `data-motion-phase` and
    `data-motion-presence`, read through `presencePhaseOf`; it exists only while a state is remembered, and it is
    disconnected when the state claims, is unset, or is detached. Its callback is a microtask of the task that wrote
    the mark, so the claim is created before that task's paint.
  - Nothing is added to `presence-state.ts`: the core's `writePhase` stays a write, and the core's budget is not
    touched. The presence trigger no longer asks for a recheck, and no `recheckStates` is exported or needed: a
    presence written by someone else only has to write the phase.
  - A state that was already held when the exit starts is not touched by this rule: the exit covers it or not as the
    levels say, and it is released when its trigger says so.
- **`hidden`.** An element that stays in the DOM follows `setPresentByHidden(element, present, [attachment])`: an
  `Attachment` is a `PresenceTaker` [Doc: `hidden-presence.ts`], so the function is used as it is.
- **The policy turning to reduced while an entry or an exit runs** seeks it to its end, as today.
- **Changing the presence of an attached element is not an attach** [Design; review of task 14/35]. `update` with
  another motion or other options for `presence` (`presence: open ? 'rise' : 'fade'` on a shown element) **keeps the
  presence**: the phase, `inert`, the present state and every claim it holds stay as they are, and no entry plays.
  The binding takes the new description in place; it is not released and bound again.
  - The new motion is used from the next entry or exit. An entry or an exit that is running goes on with the motion
    it started with.
  - This is the rule of §3.7 applied to itself: the element was painted before the change, so it has no entry. The
    comparison of §3.3 still decides whether anything changed at all.
  - Only a description without `presence` removes it (case O6). A change of `present` in the same `update` is read
    after the new description is in place: the exit, or the entry, it asks for plays with the new motion.
- **What a trigger receives** [Design; review of task 14/35]. `TriggerRuntime`, the object every trigger is given
  (the built-in ones and those of `defineTrigger`), carries what all of them use, and `owner` is part of it
  (§3.4). `present` and `enterOnAttach` are the presence's and are not on that type: the engine gives its presence
  trigger a `PresenceRuntime`, which extends it with `present(): boolean`, read when it is used (a value copied at
  binding is stale after an `update`), and `enterOnAttach: boolean`. A defined trigger never sees them.

### 3.6 Events and the mark

- **`motion-start`** then **`motion-end`**, `CustomEvent`s dispatched on the element, `bubbles: false`,
  `composed: false`, not cancelable. `detail`:
  `{ trigger: string; phase: 'enter' | 'exit'; reduced: boolean }`, and `outcome: 'finished' | 'cancelled'` on
  `motion-end`.
- Who dispatches: an entry and an exit of `presence`; each transition of a state (`enter` when it becomes active,
  `exit` when it stops); a manual play (`trigger: 'manual'`, `phase: 'enter'`). A driver dispatches nothing. A
  legacy binding dispatches nothing.
- A transition that is replaced before its end dispatches `motion-end` with `cancelled`, before the `motion-start`
  of what replaces it.
- **The order, and how it is kept** [Design; reviews of tasks 11/35 to 13/35]. Every `motion-start` has exactly one
  `motion-end`, and on a takeover the end of what is replaced comes first, whoever replaces it: the same trigger (a
  state released during its own transition) or another one (a press over a hover in transition, an exit over a
  manual play). A handler may call the registry again (`play` B when A ends): the two rules still hold.
  - A promise cannot keep that order (`handle.finished` is read a microtask later), and a listener called in the
    middle of a registry call would change the registry under it. So **the registry owns the order, with one
    queue**. `hold` and `play` take `onStart?: () => void` and
    `onSettle?: (outcome: 'finished' | 'cancelled') => void` in their options. The registry never calls them while
    it works: it appends them to a queue, in the order in which things happen (the `onSettle` of what a call
    replaces, then the `onStart` of what it creates, then that claim's own `onSettle` if it is settled already:
    held at once, covered from its start), and **drains the queue at the end of its outermost call**, when its state
    is whole again, before that call returns. The reaction to a natural end is such a call.
  - **A registry call made from a listener only appends**: it does its work at once, on a registry that is whole,
    and its notifications join the same queue, behind those already waiting. One loop drains it, first in, first
    out, until it is empty; it is drained in a `finally`, so a call that throws leaves none behind.
  - **A trigger dispatches both events from those two callbacks**, and never `motion-start` by itself. The
    `outcome` field that an earlier revision put on `HeldClaim` and `PlayedClaim` is not needed and is removed.
    The registry still dispatches no event itself.
  - **What a play chained from a `motion-end` sees.** B takes over A; a handler of A's `motion-end` plays C. The
    handler runs when B is already in place, so C is an ordinary claim that arrives after B: at the same level it
    replaces B, under a higher B it is covered. The events, for a replacement: A `start`; A `end` `cancelled`; B
    `start`; B `end` `cancelled`; C `start`; then C `end`. For a play chained from a natural end: A `start`, A `end`
    `finished`, C `start`, C `end`, one animation.
  - **A state activated and released in one task**: `motion-start` (`enter`), `motion-end` (`enter`, `cancelled`: it
    never reached its frame), `motion-start` (`exit`), then the `motion-end` of the exit when its return ends,
    `finished`. The return is played as any other, from the current value; nothing is special-cased for a short one.
  - A state released once it holds dispatches the exit's pair only: its entry ended, `finished`, when it reached its
    frame.
- Under reduced motion both are dispatched in the task of the trigger, `motion-end` with `finished`; with the
  `fade` form, `motion-end` waits for the fade.
- **`data-motion-phase`**: `enter`, `rest`, `exit`; the presence's only. **Both presences write it** [Design;
  §6.6: the legacy write had been left out for the core's weight]. A legacy presence writes it with `writePhase`
  wherever it writes its old mark (`entering` with `enter`, `present` with `rest`, `exiting` with `exit`) and
  removes it where it removes that one, so an author's CSS and a remembered state (§3.5) read one attribute for both
  models from this step on. It keeps writing the old mark until step 5/8. `presencePhaseOf` still reads either:
  server content carries the old mark alone until a binding has written the new one.
- **The old mark and the new attribute have one name**, `data-motion-presence`: the old model writes
  `entering | present | exiting` there and an author of the new HTML writes a motion name. The rule [Design]:
  - the new presence never writes `data-motion-presence`; only a legacy binding does, with its old values;
  - the three old values are reserved motion names (§3.1), and the scanner reads a `data-motion-presence` holding one
    of them as the mark, not as a trigger;
  - an element cannot have both presences (§5.1), so the two never write the same attribute;
  - one reader, `presencePhaseOf(element)`, in `presence-state.ts`, returns `enter`, `rest`, `exit` or undefined
    from either attribute. `layout/flush.ts` (`isPresenceBusy`), `box.ts`, `shared-registry.ts`, `layout/scope.ts`
    and `scope-entry.ts` read the phase through it [Doc: grep of `data-motion-presence`, 2026-11-28].

### 3.7 The first frame

- **`enterOnAttach`** defaults to true for an element inserted after the first paint and to false for content painted
  before it was attached. Who decides: the scanner passes `false` for the elements of its first scan and `true` for
  an insertion (today's `entering` [Doc: `connect.ts`]); React passes `false` while hydrating (today's `settled`
  computation [Doc: `useMotion.ts`]); a bare `attach()` defaults to true. An element whose `data-motion-phase` is
  `rest`, or whose old mark is `present`, attaches without an entry whatever the option.
- **`enterOnAttach` is about the `attach`, and about nothing after it** [Design; review of task 24/35]. A presence
  that an `update` adds to an attachment that exists joins an element that is already on screen: it plays no entry,
  in every syntax and whatever the option said at the attach, and starts at `rest` (or, with `present: false`, in
  its exit's last keyframe, at once). Its next exit and entry play as usual. The engine applies this, not each
  adapter: it is the rule of the first point, "content painted before it was attached".
- **No flash.** The entry's animation is created in the task that attaches, with `fill: 'both'`, so its first keyframe
  is what is painted first, during a `delay` too. React attaches in the commit (a callback ref); the scanner attaches
  in the `MutationObserver` callback, a microtask (the model, §7.6).
- **The engine may not have landed** (§6.2) [Design; weight ruling; kept while the old model is in the core and
  removed with it, §6.6 (b)]. `attach` then returns its `Attachment` at once
  and binds when the engine lands, **as content painted before it was attached**: no entry, whatever
  `enterOnAttach` says (the rule of the first point, and of a name defined later, case F5). Until then the element is
  what the stylesheet makes it; `update`, `detach` and `setPresent` are recorded and the last ones win; `play`
  returns a handle that plays when the engine lands. An element attached absent takes `inert` and the phase `exit`
  at once (they are in the core) and its exit's last keyframe when the engine lands.
  - Who starts the load: the scanner, as soon as a scan meets a `data-motion-<trigger>` attribute; `attach` itself,
    at its first call. So the engine is there for every insertion that follows the first scan, and for everything a
    hydrated React tree mounts later.
  - **Who must not wait imports the entry**: `import '@udixio/motion/engine'` evaluates it with the page's own
    bundle, and `attach` then binds in the calling task from its first call. It is the writing for a page rendered on
    the client whose first paint must play an entry, and for an element attached absent that must never be seen.
    The docs of the slice say it in one sentence where they name `attach`.
- **An absent element** (`present: false` at attach) takes the last keyframe of its exit at once (under reduced
  motion: its rest, with the opacity of that keyframe), the phase `exit` and `inert`, as today.
- **A state has no first frame. A driver** writes at its first progress; until its module lands the element is at rest.
  The slice measures the jump (§7.5) and changes nothing else.
- **Svelte, and how it knows** [Design; plan question 6]. Svelte 5 gives a component no public way to tell a hydration
  from a client mount: `hydrate()` and `mount()` are documented with their options only, `onMount` and `$effect` "do
  not run during server-side rendering" in both cases, an attachment runs "in an effect" when its element mounts with
  no word on hydration, and `svelte/reactivity` exports no such flag [Doc: svelte.dev, `svelte`, `{@attach}`,
  `svelte/reactivity`, fetched 2026-11-28]. The `hydrating` flag is in `svelte/internal`, which is not public: it is
  not used. The model's rule does not need Svelte anyway: it speaks of **content painted before it was attached**,
  which is a fact of the document.
  - **The mechanism, in the core** (`inserted.ts`, exported): `watchInsertions()` starts, once per document, a
    `MutationObserver` on the document (`childList`, `subtree`) that records in a `WeakSet` every node a script
    adds once the document is no longer loading (`document.readyState` is not `'loading'`: what the parser adds is
    page content). `insertedByScript(element)` first drains the pending records with `takeRecords()`, which "returns
    a list of all matching DOM changes that have been detected but not yet processed" [Doc: MDN], so that it is exact
    even when the attachment runs in the task that inserted the element; then it is true when the element or one of
    its ancestors is in the set.
  - **The Svelte adapter** calls `watchInsertions()` when its motion module is evaluated, and the attachment's default
    becomes: `settled: !insertedByScript(target)`. Server content that Svelte hydrates was put there by the parser and
    is reused, not inserted: no entry. An element that an `{#if}` or a client mount creates later is inserted by
    script: its entry plays. An explicit `settled`, and the old mark `present`, still win.
  - **An element that is not in the document when it is attached was inserted by script** [Design; Task 26/35]:
    `insertedByScript` is true for a node that is not connected. It has never been painted, so it is not page
    content, and the observer, which watches the document, cannot have seen it. Its entry plays.
  - The adapter passes `settled: undefined` for an element inserted by script, not `false`: the core reads
    `options.settled ?? mark`, so the old mark `present` still wins, as the last sentence above requires.
  - **What the parser added is page content, even when its records arrive late** [Design; review of task 26/35].
    The observer must judge a record by when the node was added, not by the `readyState` at the delivery. So
    `watchInsertions` listens to `readystatechange`: when the document stops loading, it first takes the pending
    records (`takeRecords()`) and drops them, as page content, and only then starts recording. A blocking script
    that called `watchInsertions` before the parsing ended no longer sees the server content as inserted.
  - **A shadow tree** [Design; same review]. The walk up the ancestors crosses a shadow root to its host. The
    observer does not see inside shadow trees, so an element in one is answered from what is known: **it counts as
    inserted by script**, whatever its host is, because a shadow tree is nearly always built by a script on the
    client; its entry plays, which is what the adapter did before this step. Server content in a declarative shadow
    root is the case it gets wrong (its entry replays): the author passes `settled: true` there, and the docs of
    the adapter say so in one sentence.
  - **Where it errs, and on which side.** Nodes added before the module was evaluated are unknown and count as page
    content: no entry, never a flash. Server HTML that a script injects (`innerHTML`, a fragment fetched and inserted)
    and then hydrates counts as inserted: its entry replays, which is today's behaviour, not a regression; the author
    passes `settled: true` there. A hydration that Svelte repairs by creating the nodes again plays the entry of what
    it created.
  - **The test cannot be the plan's jsdom one**: a test that writes the server HTML with `innerHTML` is the injected
    case above. Case O5 is a browser test on a page whose server HTML is parsed, in the form of the existing
    `packages/tailwind/tests/*-svelte-hydration.browser.spec.ts` [Doc: ls]. `inserted.ts` has a unit test of its own
    (a node added while loading, after loading, a descendant of an added node, the drain in the same task).
  - React and the scanner keep their own signals at this step (§3.7, first point). Step 5/8, which gives the three
    adapters and a bare `attach()` one default, may move them to this one; nothing here depends on it.
- `enterOnAttach: true` on server content is reported once in development and plays no entry, until the adapters
  render the first keyframe (step 5/8).

### 3.8 The reduced path

Reduced means: the policy is reduced, or `--udx-motion: none` applies to the element, or its scale is 0. Under the
last two, `fade` is `end`.

| Trigger          | Default | What happens                                                                                                                                                                                                                                                                                                                                                 |
| ---------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `presence`       | `fade`  | Only `opacity` animates, on `spring.default.effects`: the motion's opacity keyframes, or, when it has none, a fade the reduced form adds: from 0 to the element's own opacity on an entry, from it to 0 on an exit (below). Every other property is set at once: at its end on an entry (which, at `release`, is nothing written), kept as it is on an exit. |
| `hover`, `press` | `end`   | The frame is held at once and given back at once; no transition is created: the hold is the animation of §3.4, created at once.                                                                                                                                                                                                                              |
| `scroll`         | `none`  | No animation; the element keeps its rest. The policy turning back starts it at the current scroll position.                                                                                                                                                                                                                                                  |
| manual           | `end`   | The last keyframe at once, kept or released as `atEnd` says.                                                                                                                                                                                                                                                                                                 |

- **The fade a reduced form adds is not the author's keyframe** [Design; review of task 13/35]. When the motion names
  no opacity, `fade` animates one of its own. It never aims at 1: on an entry or a manual play it is one keyframe,
  `opacity: 0` at `offset: 0`, with its end left out, so it ends on the element's own opacity (0.6 stays 0.6); on an
  exit it starts from the current opacity and ends at 0. **`atEnd` does not apply to it**: under `keep` and under
  `release` it is released (a kept frame is what the motion's last keyframe names, §3.4), and only the `hold` of a
  presence's exit holds it, since it is what hides the element until it is hidden. An opacity the motion does name
  is the author's, and is kept as written.
- The motion's `reduced` overrides the default under any trigger: `fade`, `end`, `start`, `none` or a keyframe.
  Under a state, `fade` animates the opacity of the frame and sets the rest at once, both ways; under a driver, `fade`
  is `none`; `start` under a state is `none` (the model, §3.1.4).
- The policy is followed while attached (`runtime.policy.subscribe`, as the bindings do today): a held state stays
  held; a running transition is finished at once.
- `resolveReducedRender` and `reduced-render.ts` stay the old path's.
- **A state that stops under `fade`** [Design; review of task 4/35]. `ReducedPlan` gains no field: neither a release
  flag nor the rest frame. It describes the held frame only, and for a state it is the same in both phases on purpose:
  it **partitions the frame's properties**, `fade` naming those that animate (the opacity) and `set` those that change
  at once. Where a property goes when the state stops is not the plan's to know and not the trigger's to read: it is
  the registry's hand-back (§3.4), whose target is a covered state's frame, a kept frame, or rest by an end keyframe
  left out. So the state trigger does not rebuild a plan from a rest it has read. It passes the partition to the
  registry, both ways:
  - becoming active: the `set` properties are held at once, the `fade` property goes to its held value on
    `spring.default.effects`;
  - stopping: the `set` properties are handed back at once (no return transition), and the `fade` property is handed
    back by the ordinary return, on `spring.default.effects`: the opacity goes back to whatever is under it.
  - For this, `ClaimRegistry.hold` and `HeldClaim.release` take the channels to change at once
    (`{ atOnce?: Iterable<Channel> }`); under `end` every channel of the frame is in it, which is the R1 path. The
    frames `reducedPlan` returns for a state's `exit` are therefore read for their keys, not their values, and its
    TSDoc says so.
- **The timing of a driver group at this step** [Design; same review]. Confirmed: for `scroll`, the only driver of
  step 3/8, the group's timing is the length of an animation that is sought or run by a timeline, and nothing else; its
  duration is never a time anyone sees and its easing is `linear` by §3.2. The constant in `timing-plan.ts` is that
  length, not a default of drivers. The model's rule that `loop`, the time driver, reads the motion's timing (its
  duration is the period) is implemented with `loop` at step 5/8: the plan then takes the motion's timing for that one
  driver, and nothing written now has to change shape for it.

### 3.9 Layout with a held state

The layout stays a legacy binding in the slice (`data-motion="reflow"`, `name="reflow"`). Three things go wrong today
when a state moves `translate` or `scale` of an element the engine follows [Doc: `layout/flush.ts`, read; Hyp for
the visible effect, each confirmed by a failing test before it is fixed]:

1. **At rest**, the engine compares the element's visual box with the one it cached, and a visual box includes the own
   transform. A hover alone therefore looks like a move, and the next flush plays a flight from the old place.
2. **A flight that starts during a transition** takes the own transform of that instant as its rest, and its animation,
   created later, hides the transition; at its end the element jumps to where the state has gone.
3. **A state that changes during a flight** is hidden by the flight, then appears at once when the flight ends.

The contract between the registry and the engine [Design]:

- **At rest, the engine compares layout boxes when the visual box differs.** If the layout box (the visual box with the
  own transform undone, `toLayoutBox`) is the cached one, nothing moved: the engine refreshes its cached rest and
  visual box and plays nothing. This costs one computed style, only for an element whose visual box changed.
- **Before a flight is planned for an element**, in the engine's write pass, it calls
  `engineModule()?.settleClaims(element, ['x', 'y', 'scaleX', 'scaleY'])`: the transitions on those channels finish at once, so the
  rest the engine then measures is where the state is going. The flight starts from the place on the screen (measured
  before) and carries the remaining travel.
- **While an element flies**, a hold or a release on one of those four channels is applied at once (no transition of
  its own), **inside the flight's own replanning** [Design; the diagnosis of Task 27/35]. The registry calls
  `layoutEngine().retarget(element, change)`, where `change` is its own at-once hold or release, and the engine
  does four things in that order, in one task: it reads where the element is and its velocity (`flyingChange`),
  stops the flight, runs `change`, then measures the new rest and plans the flight again towards it.
  `layoutEngine().isFlying(element)` tells the registry which case it is in.
  - Why `change` runs inside: a hold created while the flight is on top reads its base through the flight (the
    axis it does not name took the flight's value, and the card settled beside its place). With the flight stopped
    the read is the element's own. `retarget(element)` without `change` plans again from a rest that has already
    changed.
  - The hold applied at once is the hold of §3.4, persisted: the flight, created after it, hides it, and it is seen
    in the frame where the flight ends. A release applied at once cancels the hold with no return.
- **"A hold or a release" means every change the registry makes at once on those channels** [Design; review of task
  27/35]: a hold, a release, a `handle.cancel()`, `forget` (a `detach`, an `update` that replaces the state), a kept
  frame set or removed, and what a hand-back shows at once. On a flying element each of them is the `change` of a
  `retarget`; none writes beside it. One function in the registry decides it, so that a new way to change a claim
  cannot forget the flight: otherwise the flight keeps aiming at a rest that is gone, and jumps at its end.
- **Out of this step: a state on a child that a flying parent carries.** The engine moves such a child as content of
  the parent's flight, and `isFlying(child)` is false. A state that changes on it during that flight is not covered
  by L1 to L4 and is not made right here: it belongs with the layout's own rework. The step's report lists it as a
  known limit.
- **During a flight the travel of a state is the flight's** [Design; the gap found by Task 27/35]. The hold is at its
  frame at once and the replanned flight carries the difference to the screen, with the layout's spring
  (`spring.default.spatial`) and the velocity it had. **The state's own timing is not played while the element
  flies**; it is played again by the next change once the flight has ended. Giving each axis of one flight the
  spring of the state that moved it was not taken: it puts two timings in one animation of `translate`, which
  §3.4 excludes until step 4/8, and it grows the layout entry for a difference of a few frames.
  - **So the reference of L2 to L4 is a flight, not the state alone.** The twin is the same card in the same list,
    retargeted in the same task by a plain change of its rest (`retarget(twin, () => { twin.style.translate = … })`,
    or `scale`), with no registry: the two are compared by `expectNoJump`, **by timeline time, not by frame
    index** (an awaited action takes 20 to 53 ms), and they must agree at the end. The cards are wide enough for
    the pointer to stay inside the old and the new box.
  - The docs say it in one sentence (§8): "While an element is moved by a layout, a state that changes moves with
    it, on the layout's spring; its own timing applies again once the move has ended."
- **A flight that starts during a state's transition starts from that transition's end, at rest velocity** [Design;
  Task 27/35]. `settle` puts the state at its frame, and the flight carries the travel that was left; what §3.9
  carries from one flight to the next is a flight's velocity, not a running transition's. So there is a kink in the
  velocity at that instant, and no jump in the position.
  - **Not carried at this step.** The transition of a state is candidate A (§3.4): a `linear()` easing, whose handle
    gives no velocity, so there is nothing exact to hand to the flight, and an estimate from two reads would cost a
    forced frame. It is the same reproach as question 3 of §11 (a state that restarts at zero velocity), and it is
    settled with it: if the maintainer picks candidate C, the tween knows its velocity, and `settle` can give it to
    the flight that follows; the task that ships C (Task 35/35, part 2/4) then adds it, with L3b and L4d compared
    over one window. With A it stays as it is.
  - **Carried since the fix round of Task 35/35, part 2/4** [Design; §9.2, "After gate 2/3", point 5]. C shipped:
    `settle` returns the velocity of each channel it settles, and the flight planned in that flush starts with it.
    The kink is gone where the transition was the spring tween's; a transition the tween declined (a curve
    timing, another property) still hands the flight a rest velocity. L3b and L4d are compared over one window
    against an analytic reference, and the windows of the next bullet are no longer used.
  - **Until then L3b and L4d are compared by windows**: before the removal, with the state played alone; from the
    removal to the release, with a twin that starts from the same place and receives its rest in the removal's task;
    after the release, with the state alone. Each window uses `expectNoJump` with its own reference.
- **`settle` finishes a transition and creates its hold in the same call.** Left to the reaction to `finished`, the
  hold was created after the flight's animation and hid it. The swap of §3.4 is done in `settle`, before it returns.
- **A flight that is planned again starts at the time its position was read.** A new WAAPI animation starts at the
  next frame, so a flight replanned between two frames stood still for one (the element was read at the last
  frame's time). The WAAPI provider's play takes an optional start time (`providers/waapi.ts`, where it creates
  the `Animation`: `animation.startTime`), and the layout passes `document.timeline.currentTime` when it replans a
  flight; a first flight does not pass it. The provider is in the core: its bytes go in the ledger (§6.5).
- **The layout entry reaches the registry through `engineModule()`, and imports nothing of the engine** [Design;
  §5.1]. It calls `engineModule()?.settleClaims(element, channels)`: `settleClaims` is the engine's (`claims.ts`),
  it does nothing for an element that has no registry, and the call does nothing while the engine is not loaded.
  `feature-loader.ts` is a module the layout entry has already, so the entry does not grow by the registry, and a
  page with a layout and no new trigger pays the test of one variable. There is no `registerSettler`. The other
  direction needs no seam either: the registry calls `layoutEngine()` (`layout-loader.ts`), and does nothing when
  the layout engine is not loaded.
- `retarget` and `isFlying` are added to the layout entry's public functions. The `layout` entry weighs 13.3 kB for
  a ceiling of 14.1 [Doc: `size-report.json`, `.size-limit.json`]: §6.3 applies.

### 3.10 HTML

One attribute per trigger, whose value is a motion name, and one attribute per option, named after its trigger (the
model, §5.5). The slice reads:

```html
<li data-motion-presence="rise">…</li>
<div data-motion-presence="rise" data-motion-presence-exit="fade" hidden>…</div>
<p data-motion-presence-exit="fade">…</p>
<article data-motion-hover="lift" data-motion-press="dip">…</article>
<img
  data-motion-scroll="parallax"
  data-motion-scroll-range="cover"
  data-motion-scroll-container="#feed"
/>
```

| Attribute                                             | Value                                                                                                                                            |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `data-motion-presence`                                | A motion name: the entry, and the exit backwards.                                                                                                |
| `data-motion-presence-exit`                           | A motion name, or `none`. Alone, the element has no entry.                                                                                       |
| `data-motion-presence-enter-on-attach`                | `true` or `false`.                                                                                                                               |
| `data-motion-restore-focus`                           | Unchanged: a selector.                                                                                                                           |
| `hidden`                                              | Unchanged: the presence of an element that stays in the DOM.                                                                                     |
| `data-motion-hover`, `data-motion-press`              | A motion name.                                                                                                                                   |
| `data-motion-scroll`                                  | A motion name.                                                                                                                                   |
| `data-motion-scroll-range`                            | A range name, or two offsets separated by a comma (`entry 0%, cover 50%`; with `data-motion-scroll-track="container"`: `scroll`, or `0%, 50%`).  |
| `data-motion-scroll-axis`, `data-motion-scroll-track` | The option's word.                                                                                                                               |
| `data-motion-scroll-container`                        | A selector, looked up in the document when the trigger is attached; one that matches nothing is reported in development and the default applies. |
| `data-motion-<name>`, `data-motion-<name>-<option>`   | A trigger defined with `defineTrigger`: a motion name, and its options as strings.                                                               |
| `data-motion-phase`                                   | Written by the package.                                                                                                                          |

- A boolean is `"true"` or `"false"`; the attribute alone is `"true"`.
- The scanner (`connectMotion`) selects and observes these attributes beside `data-motion`, and builds one
  `attach` per element from them; a change of one of them is an `update`; a removal of the last one is a
  `detach`. A trigger defined after the scanner connected adds its attributes to the selector and the observer
  [Test: that `observe()` called again on the same root replaces its options in the three engines].
- **The scanner observes exact names, and learns them in three steps** [Design; the stop of Task 22/35]. An
  unfiltered observer would make the scanner react to every attribute the package itself writes
  (`data-motion-phase`, `data-motion-dragging`…) and need a complete list of them, which the next write would
  break; and an `attributeFilter` takes whole names, so the options must be named too.
  1. **In the core, five constants**: the four built-in trigger names of the slice (`presence`, `hover`, `press`,
     `scroll`) and `presence-exit`, because an element may carry an exit alone (`<p data-motion-presence-exit="fade">`,
     above) and would never be found by the other four. The first scan selects and observes those five attributes.
     Meeting one starts `loadEngine` and `loadAttributes` (§6.5).
  2. **From the `attributes` entry, the options of the built-in triggers**: when it lands, the scanner asks it for
     the exact attribute names of the table above (`attributeNames()`), observes again with them, and reads each
     element through `readAttributes`. No element is attached before that, so no option change is missed.
  3. **From the engine, the defined triggers**: the map of definitions is the engine's (§6.5 c). When the engine is
     there (it is, for a page that defines a trigger, since `defineTrigger` is its export), the scanner subscribes
     through `EngineApi`'s `onTriggerDefined`, reads those defined before it connected from `definedTriggers()`
     (`onTriggerDefined` does not replay), and `resolveTrigger` gives it a definition: each one adds
     `data-motion-<name>` and its options to the selector and the observer, and the root is scanned for it. For the
     core to know when the engine arrives, `feature-loader.ts` gains `whenEngine(listener)`, called at once when it
     is already there.
- **A defined trigger declares its options**: the three contracts gain an optional, additive field,
  `options?: readonly string[]`, kebab-case names. They are the `data-motion-<name>-<option>` attributes the scanner
  observes and reads for it; one that is on the element and not declared is reported once in development, as an
  unknown option of a built-in trigger is, by the reader (`html-attributes.ts`), which is the only code that sees
  the attributes. A trigger that declares none has no option in HTML; in `attach`, its
  options object is passed as it is, declared or not.
- **This replaces §6.5 (c)'s "the scanner hands to the engine every `data-motion-<word>` that is not the package's
  own"**: nothing is detected by exclusion.
- **One list of the built-in names** [Design; review of task 22/35]. `BUILT_IN_TRIGGERS` (`presence`, `hover`,
  `press`, `scroll`) is written once, in a small module of the core with no import, and exported from the main
  entry with its type. The engine's check of reserved trigger names reads it; the scanner's starting names are that
  list and `presence-exit`, derived, not written again; the attributes entry's table of options is typed
  `Record<BuiltInTrigger, readonly string[]>`, so its keys are checked, not listed.
- **What the scanner and the reader name is exported**: from the main entry, `STARTING_TRIGGERS`,
  `OLD_PRESENCE_MARKS`, `LEGACY_ATTRIBUTES` and `restoreTargetOf` (they are in the core already, so the export
  costs nothing); from `@udixio/motion/attributes`, `BUILT_IN_OPTIONS` beside `attributeNames` and
  `readAttributes`. `attributeNames(defined)` takes the defined triggers and returns their attributes too, so the
  flattening of declared options is the entry's and not the core's.
- `data-motion` and its list keep working, on the same element too (§5.1).
- A motion is always a name in HTML.

### 3.11 React

```tsx
<Motion as="li" presence="rise">…</Motion>
<Motion presence={{ enter: 'rise', exit: 'fade' }} present={open} onMotionEnd={(event) => done(event.detail)} />
<Motion as={Card} hover={{ keyframes: { scale: 1.04 } }} press="dip" />
<Motion as="img" scroll={{ motion: 'parallax', range: 'cover' }} />
<Motion name="reflow" hover="lift" />
```

- **New props of `<Motion>`**: `presence`, `hover`, `press`, `scroll`, `triggers`, `onMotionStart`,
  `onMotionEnd`, with the core's types. `name` and every prop of today stay (the model, §7.7). None of the new names
  is a native attribute.
- **`useMotion`** gains the object form beside today's: `useMotion(options)`, where `options` is
  `Triggers & { present?, onMotionStart?, onMotionEnd?, name? }`. It is told from a source by its shape: a string, an
  array, or an object with `keyframes` or `spec` is today's first argument. It returns `ref`, `mounted`, `play`,
  `binding`, and today's `getBinding`. The object form also takes `state`, `settled`, `shared` and `paused`, with
  today's meaning: they are the options of the legacy sources given by `name`, which `<Motion>` must be able to
  pass on while both models live in one hook. They go with the old model at the end of step 5/8, and the docs of
  the slice list them as such.
- **One ref callback attaches both sides**: the legacy sources through `motionsWhenDefined`, as today, and the
  triggers through one `attach`; `present` goes to both; `mounted` stays true until both exits have ended; a
  change of a trigger prop is an `update` (no re-attach of the element).
  - **The two sides have two lifetimes** [Design; review of task 24/35]. The attachment lives as long as the
    element: it is made when the ref receives the element and detached when it is released, and nothing else
    detaches it. A change of `name`, `shared` or another legacy option binds the legacy sources again, as today, and
    does not touch the attachment: a hover, a press or an exit in progress goes on. The ref callback therefore does
    not depend on the legacy key; the legacy binding is redone in an effect of its own, on the element the ref holds.
  - A trigger prop that appears in a later render is an `update`, so the rule of §3.7 applies: a presence added
    that way plays no entry.
- **`enterOnAttach`** is passed `false` while hydrating unless the prop sets it, with the computation `settled`
  uses today.
- **`motionRef`**: `play(what)` keeps today's meaning for no argument and for the five kind words (reserved motion
  names since §3.1) and otherwise is `Attachment.play`; `binding(trigger)` is new; `getBinding(kind?)` stays.
  - **`play(source)` always returns a handle** [Design; Task 24/35]. An element that names no trigger has no
    attachment, so that a legacy element never loads the engine; but a manual play is a use of its own ("play this
    when I click"), and `undefined` for it would be a trap. The first `play(source)` on such an element attaches it
    with an empty description (`attach(element, {})`, which is a valid attachment) and plays through it; the engine
    loads at that call, and the handle is the facade's waiting one until it lands (§3.7). An element that never
    calls `play(source)` still attaches nothing. `detach` at unmount covers that attachment like any other.
- **Events**: `onMotionStart` and `onMotionEnd` are listeners on the element `Motion` renders, added in the ref
  callback, and they receive the `CustomEvent`. **For a component (`as={Card}`) that element is the wrapper**, not
  the component's root [amended after Task 24/35]: the core dispatches on the attached element (§3.6), which is the
  wrapper, the events do not bubble, and the box only receives the claims. Nothing changes in the core.
- **A component** (`as={Card}`): the wrapper carries the phase, `hidden` and `inert`; the claims and the
  listeners of `hover` and `press` go to the box, through `boxless`, as the pixels do today.
- **`step` becomes `sequenceStep`, now** [the model, §2.4: "`step` (React) becomes `sequenceStep`"; applied after
  Task 24/35]. `<Motion as={TextField}>` showed why the model fixed it: `step` is a native attribute, and `Motion`
  took it from the component it wraps. The prop of `<Motion>` and the matching option of `useMotion` are renamed,
  with no alias (nothing is published); `step` then reaches the wrapped component like any other of its props. The
  HTML attribute `data-motion-step`, the Angular input and the Svelte option are not touched at this step.
- `<Presence>` is not changed: its children's presence reaches `attach` through the same `present`.

---

## 4. C1: the mechanism of a channel

### 4.1 The facts

| #   | Fact                                                                                                                                                                                                                                                                                                                                                                | Tag                                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1   | The WAAPI provider writes `translate` whole from `x` and `y` (a missing axis is 0), and `scale` whole from the scales (a missing axis is 1).                                                                                                                                                                                                                        | [Doc: `providers/waapi.ts`, `frameToKeyframe`]                                                                   |
| 2   | With the default composite operation, `replace`, "the keyframeEffect overrides the underlying value it is combined with". Two animations on `translate` therefore do not combine per axis: the one created last gives both axes ("typically, when two animations would set the same style property of the same element, the one created last overrides the other"). | [Doc: MDN, `KeyframeEffect.composite`; Using the Web Animations API]                                             |
| 3   | `composite: 'add'` adds the effect "to the underlying value"; the option is Baseline widely available (September 2022). How two `translate` values or two `scale` values add is not written for the individual properties: the draft gives their animation type ("by computed value") and defines addition and accumulation for transform lists only.               | [Doc: MDN; CSS Transforms 2 draft] then [Test]                                                                   |
| 4   | The computed value of `translate` keeps its percentages.                                                                                                                                                                                                                                                                                                            | [Doc: CSS Transforms 2 draft]                                                                                    |
| 5   | A custom property interpolates once it is registered (`CSS.registerProperty` or `@property`, Baseline 2024, since July 2024). Registering a name twice throws `InvalidModificationError`; a JavaScript registration wins over a CSS one; an initial value must be computationally independent.                                                                      | [Doc: MDN]                                                                                                       |
| 6   | An animation given one keyframe with `offset: 0` takes its end from the current state.                                                                                                                                                                                                                                                                              | [Doc: MDN, `Element.animate()`]                                                                                  |
| 7   | Browsers remove a finished, filling animation once a later one overrides every property it sets.                                                                                                                                                                                                                                                                    | [Doc: MDN, Using the Web Animations API]                                                                         |
| 8   | An animation of `translate` or `scale` with `replace` can run on the compositor; an animation of a custom property, or with another composite operation, cannot.                                                                                                                                                                                                    | [Hyp]: Chrome's page says only that the failure reasons are in the DevTools trace; not found in an official list |

### 4.2 The decision

**A property is animated whole as long as one claim holds it, and split per axis only when two claims need its two
axes.** [Design]

**What step 3/8 does with this decision** (review 12, I5): it runs the spike, which settles the mechanism, and **builds
the whole mode only**. No scenario of the slice needs the split: its own arbitration is whole, a legacy binding holds
both axes (§5.1), and the layout is apart. `channel-split.ts` is written at step 4/8 with `timingBy`, its other user,
on the verdict of the spike, and as a module loaded the first time an element needs it. Until then a second claim on
the other axis of a property is **covered at the level of the property** (§3.4), and the axis a motion does not name
keeps its value (§3.1). `claims.ts` keeps the channel as its key and the property as its unit of covering, so that step
4/8 changes one function, not the registry.

- **Whole** (the common case, and the only one for every property that has one channel): one WAAPI animation writes the
  CSS property, as today. The slice's own arbitration, hover and press both on the `scale` shorthand, is whole: both
  claim the two channels of `scale`, so the levels decide and nothing is split.
- **Split** (step 4/8): `translate` or `scale` goes to split mode on an element when a claim must animate or hold one of its
  channels while a different claim is the top of the other (a hover on `y` while a presence moves `x`). The step
  4/8 option `timingBy` with two timings on `x` and `y` will use the same mode.
- **The split mechanism is a registered custom property per axis**:

  | Channel  | Custom property             | Syntax                | Initial value |
  | -------- | --------------------------- | --------------------- | ------------- |
  | `x`      | `--udx-motion-axis-x`       | `<length-percentage>` | `0px`         |
  | `y`      | `--udx-motion-axis-y`       | `<length-percentage>` | `0px`         |
  | `scaleX` | `--udx-motion-axis-scale-x` | `<number>`            | `1`           |
  | `scaleY` | `--udx-motion-axis-scale-y` | `<number>`            | `1`           |

  All four with `inherits: false`, registered with `CSS.registerProperty` the first time a property is split in a
  window (an `InvalidModificationError` means another copy of the package did it, and is ignored). The prefix `axis-`
  is reserved for trigger names.

- **Entering split mode**, in one task: read the computed value of the property and take each axis from it; for each
  registry animation that runs on the property, create its twin on the custom properties (the same keyframes, each axis written on its custom
  property, same timing) with the same `startTime` (`startTime` is how two animations are
  synchronised [Doc: MDN, `Animation.startTime`]) and cancel the original; write inline the custom property of each
  axis that is held or at rest, and `translate: var(--udx-motion-axis-x) var(--udx-motion-axis-y)` (or the `scale`
  pair).
- **In split mode** each axis is an ordinary one-channel property: every rule of §3.4 applies to its custom property
  unchanged, the live end keyframe and the driver included.
- **Leaving split mode**: when one claim at most is left on the property and no transition runs on it, the registry
  writes the whole value inline (or nothing, at rest) and removes the custom properties, in one task.
- **Why not whole always**: two claims on two axes is the model's own example (§3.5), and `timingBy` needs it. **Why not
  split always**: fact 8, if it holds, takes every entry off the compositor, on the lists where it matters most.
  **Why custom properties rather than `add`**: each axis keeps the plain meaning of §3.4 (a value replaces what is
  under it, `x: 0` is zero and not "where the element rests", a state above a driver hides it), whereas `add` sums with
  everything under it, cannot hide a driver on the same axis, and has an unwritten rule for `scale` (fact 3).

**Costs, accepted** [Design]:

- In split mode the property is animated on the main thread [Hyp, fact 8]. It lasts as long as two claims share the
  property.
- In split mode the axis that is at rest holds the value the stylesheet gave when the split began, until the split
  ends: a breakpoint that changes the rest `translate` of a split element is seen when the split ends.
- In whole mode the axis a motion does not name keeps the value read when the claim's first animation was created
  (§3.1): a breakpoint that
  changes it while a state holds is seen when the hold ends.
- A legacy binding animates its property whole and cannot be converted: **a legacy claim on one channel holds both
  channels of its property** (§5.1).

### 4.3 The spike, before `claims.ts` is written (gate 1/3)

One browser spec file, `packages/motion/src/spike/c1-channels.browser.spec.ts`, run alone in the three engines the
package tests (`MOTION_BROWSERS=chromium,firefox,webkit` [Doc: `vite.config.mts`]). It uses the DOM and WAAPI only,
no code of the package. Values are read with `getComputedStyle` in `requestAnimationFrame` callbacks; animations are
paused and sought (`currentTime`) wherever a case does not need real time, so that the reads are exact. Tolerances:
0.5 px, 0.005 of a scale. Its report is `docs/superpowers/reports/2026-11-28-motion-step3-c1-spike.md`: one table,
case by engine, with the values read.

| Case    | What is tested                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Pass                                                                                                                                                                                                                                                                                                                                                        |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S 1/10  | Two `replace` animations on `translate`, one to `40px 0px`, one created after it to `0px 20px`, both sought to their end.                                                                                                                                                                                                                                                                                                                                                                                                                                        | The computed value is `0px 20px`: the fact that makes the mechanism necessary. A failure here means fact 2 is wrong and the decision is reopened.                                                                                                                                                                                                           |
| S 2/10  | The four custom properties registered; inline `translate: var(…) var(…)`; two animations, one per axis, with different durations and easings, sought to 25 %, 50 %, 75 %. The same with a percentage on one axis, and with the `scale` pair.                                                                                                                                                                                                                                                                                                                     | Each axis has the value its own animation gives, at each instant.                                                                                                                                                                                                                                                                                           |
| S 3/10  | The live end keyframe: an animation of one keyframe, `offset: 0`, above (a) a lower animation of `scale` that is sought further between two reads, (b) the same on a custom property of S 2/10, (c) a stylesheet rest that a class changes half-way, (d) where the engine has `ViewTimeline`, a scroll-driven animation while the page is scrolled by script.                                                                                                                                                                                                    | At progress p the value is the mix, at p, of the held start and the underlying value **as it is at that read**; at the end it equals the underlying value, and removing the animation changes nothing.                                                                                                                                                      |
| S 4/10  | Whole to split: an animation of `translate` runs in real time; at about 40 % it is replaced, in one task, by its twins on the custom properties with the same `startTime`.                                                                                                                                                                                                                                                                                                                                                                                       | The value read just before and just after, in that task, differs by less than the tolerance; over the next ten frames it stays within 1 px of an untouched reference animation started at the same time.                                                                                                                                                    |
| S 5/10  | A hold above a driver: a zero-duration `fill: 'forwards'` animation created after a paused lower one; then the lower one is cancelled and created again, and the hold too, in one task.                                                                                                                                                                                                                                                                                                                                                                          | The hold's value is read at every frame, before, during and after; `replaceState` of the hold is `active` throughout.                                                                                                                                                                                                                                       |
| S 6/10  | `CSS.registerProperty` called twice with the same name; an unregistered custom property animated.                                                                                                                                                                                                                                                                                                                                                                                                                                                                | The second call throws `InvalidModificationError` and nothing else changes; the unregistered property does not interpolate (it is how the code detects that registration is missing).                                                                                                                                                                       |
| S 7/10  | `composite: 'add'` on `translate` (`10px 0px` on an underlying `0px 5px`) and on `scale` (`1.5` on an underlying `2`).                                                                                                                                                                                                                                                                                                                                                                                                                                           | No pass or fail: the three results are written down. They decide whether fallback 1 exists.                                                                                                                                                                                                                                                                 |
| S 8/10  | Chromium only, by hand, in the DevTools performance trace: a whole `translate` animation, then the same in split mode.                                                                                                                                                                                                                                                                                                                                                                                                                                           | No pass or fail: whether each is composited is written down, with the failure reason shown. It confirms or refutes fact 8.                                                                                                                                                                                                                                  |
| S 9/10  | The first frame: an element is inserted and, in the same task, put in split mode with an animation whose first keyframe is `opacity: 0` and `--udx-motion-axis-y: 24px`, with a delay of 200 ms.                                                                                                                                                                                                                                                                                                                                                                 | The first frame painted and every frame of the delay read the first keyframe; none reads the rest.                                                                                                                                                                                                                                                          |
| S 10/10 | An inline hold against an author's CSS transition (review 12, B2). An element with `transition: scale 200ms` (then with Tailwind's `transition` utility, then with `transition: all`). (a) A WAAPI animation of `scale` from 1 to 1.04 ends; in one task its last value is written inline and it is cancelled, in each of the two orders (write then cancel, cancel then write). (b) The return: the inline value is removed and, in the same task, an animation of one keyframe (`offset: 0`, 1.04) starts. (c) The same two with `translate` and a percentage. | (a) At each of the next twenty frames the value read is the held one, 1.04, within the tolerance, and `getAnimations()` lists no `CSSTransition`, for at least one of the two orders, the same in the three engines. (b) No frame reads a value outside the range between 1.04 and the rest, no jump, and the value ends at rest with nothing left running. |

**The verdict.**

- S 2/10, S 3/10 (a, b, c), S 4/10, S 5/10, S 6/10 and S 9/10 pass in the three engines: the decision of §4.2 stands; step
  4/8 writes `channel-split.ts` on it, and `claims.ts` is written now with the property as its unit of covering. The cases that state a fact stay as `engine-facts.browser.spec.ts`; the spike folder
  is deleted.
- **Fallback 1**, if S 2/10, S 4/10 or S 9/10 fails in an engine: the split is made with `composite: 'add'` instead: in
  split mode each axis is an animation of the property that writes its own axis and the neutral value on the other
  (`translate: 0px <y>`), added to an inline value that holds the other axis. It exists only if S 7/10 shows the same
  sum for `translate` in the three engines and one rule for `scale`. Its two limits are then written in the docs: an
  axis in split mode cannot hide a driver on the same axis, and the return to rest of a split axis aims at the rest
  read when the split began.
- **Fallback 2**, if neither holds: no split. The arbitration is per CSS property: the higher claim takes `translate`
  or `scale` whole and carries the other axis at the value it had. This changes a decision the model records (§3.5,
  the channel): it goes back to the designer, who amends the model, before anything is written.
- If S 3/10 fails for (a) or (b): the hand-back to something that runs becomes an explicit transition to the value
  read at that instant, then the release; a jump of the size of what moved underneath during the return is then
  possible, and the model's §3.5 sentence on drivers is amended. If it fails for (d) only: the scroll driver uses its
  JavaScript implementation in that engine.
- **If S 10/10 (a) fails** in an engine, in both orders: "a hold is an inline value" is dropped, **before `claims.ts` is
  written**. Every hold is then the filling animation that §3.4 kept, in revision 2, for a hold above a driver (zero duration, `fill: 'forwards'`, kept with
  `persist()`, created again above whatever is created under it): the base style never changes, so no CSS transition
  can start. Its costs are written in the docs: an animation stays alive per held property, and an author's inline
  style on a held property is hidden while the state holds. Not chosen as a fallback: neutralising the author's
  `transition` on the held property, which rewrites a style the package does not own. If only one order passes, that
  order is the rule and S 10/10 stays as a regression test.
- **If S 10/10 (b) fails**: the return to rest does not remove the inline value first; it animates to the rest read at
  that instant with the element's `transition` left as it is, then removes the inline value in the task where the
  animation is cancelled; the live end keyframe is then kept for the hand-back to a driver only, and the model's §3.5
  sentence on the return to rest is amended.
- If S 5/10 fails: a state above a driver on the same property stops the driver's animation while it holds, and starts
  it again at the hand-back.
- If `CSS.registerProperty` is missing at run time (S 6/10's detection): no split on that page; the second claim is
  covered at the level of the property, and development reports it once.

### 4.4 Gate 1/3: the verdict, the rulings, and what changes in the tasks

The spike ran (report: `docs/superpowers/reports/2026-11-28-motion-step3-c1-spike.md`, with its re-check, §9). The
decision of §4.2 stands; no fallback of §4.3 on the split is triggered. This subsection is what the controller pastes
into the briefs; §3.4 is rewritten on it.

**The block to paste into the briefs of Tasks 7/35 to 10/35, 13/35, 14/35, 16/35, 18/35 to 20/35, 22/35 to 25/35 and
27/35:**

> - `HOLD_MODE = 'filling'`. Every value the registry leaves after an animation is a hold animation: one keyframe,
>   zero duration, `fill: 'forwards'`, `persist()`. This covers a state's hold (levels 4 to 7), the exit's hold (level 9) and a kept frame (level 2, `atEnd: 'keep'`). **The registry never writes the `style` attribute**; a test never
>   asserts an inline value of the new model, it asserts the computed value, "nothing inline", and the animations
>   listed. Only a legacy end is inline (`restingFields`).
> - `ONE_ANIMATION`: on one property, at most one registry animation that is seen (a transition or a hold), above at
>   most one that runs under it (a driver or a legacy animation). A claim that starts above a held lower state or a
>   kept frame creates its animation from the current value, then cancels that hold and keeps its frame as data.
> - `LIVE_END = true` in the three engines; `RETURN_TO_REST = 'live-end'` (one keyframe at `offset: 0`, started in
>   the task where the hold is cancelled). Firefox follows a rest changed by the stylesheet two frames late: a test
>   that changes the rest by a class during a return waits two frames before it reads a mid-way value; the end value
>   is asserted as it is.
> - `HOLD_ABOVE_DRIVER = 'filling'`: the same hold, created after the driver's animation and again in the task where
>   that animation is created again. `'stop-driver'` is not used.
> - `VIEW_TIMELINE_LIVE_END`: Chromium and WebKit `true`; Firefox has no `ViewTimeline` and uses the JavaScript
>   driver.
> - Without `Element.prototype.animate` (jsdom) the player writes a hold inline and removes it at the release; only
>   jsdom tests may assert an inline value.

**The three rulings on the report's open questions** [Design]:

1. **S 3/10 (c) in Firefox is a pass.** The pass criterion of (c) is the value read two frames after the stylesheet
   changes the rest; the same-task read is recorded as a Firefox fact. `LIVE_END` is `true` everywhere, there is no
   fallback, and the cost is one sentence in the docs (§8). The model's §3.5 sentence on the return to rest is
   completed with the measure, not changed.
2. **"Every hold" is every value the registry leaves**: a state's hold, the exit's hold and a kept frame, as the
   report recommends. A kept frame or an exit hold written inline would replay the author's transition from rest
   exactly as a state's hold does [Test for the mechanism; Hyp for those two writers], and one representation gives
   the invariant "the registry never writes the `style` attribute". Legacy ends stay inline. The model's glossary and
   §3.5, which said "left inline", are amended. **Handed to step 4/8** [Test]: `animateStyle` keeps by default and has
   nineteen callers in `packages/core`; before it moves to the registry, they are read for a later inline write, or a
   read of `element.style`, on a property they kept, since a hold hides the first and empties the second.
3. **One registry animation per property**, as the report recommends, with two precisions (§3.4): a kept frame is
   covered like a held state; a claim the registry does not animate (a legacy play, a layout flight) cancels nothing,
   and the hold stays persisted under it.

**S 8/10 is still to do, by hand, before step 4/8 starts** (Chromium DevTools, Performance, the "Animations" track
and its "Compositing failed" reason). It gates nothing in step 3/8, which builds the whole mode only. Two reads, in
one session:

- (a) as written in §4.3: a whole `translate` animation, then the same in split mode. If fact 8 holds (whole is
  composited, split is not), nothing changes and §4.2's cost becomes [Test]. **If it does not hold** (a whole
  `translate` with `replace` is not composited either, or the split one is), "why not split always" loses its ground:
  the designer of step 4/8 decides between split-on-demand and split-always before `channel-split.ts` is written, and
  the first cost of §4.2 is rewritten. Nothing coded at step 3/8 depends on the answer: `claims.ts` keeps the channel
  as its key either way.
- (b) added by this gate: an element held by a zero-duration filling `scale` hold, at rest for a few seconds. Whether
  it stays on its own compositor layer is written down [Hyp: it may]. If it does, a hold costs memory per held
  element, which matters for kept frames (they last): it is given to the designer of step 4/8 with the
  `animateStyle` reading of ruling 2, and may send long-lived kept frames back to an inline value where no
  transition of the author can exist.

**What changes in the tasks** (the plan is edited by the controller from this table; a task not listed is unchanged):

| Task                                                  | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2/35 Step 5                                           | The fact cases move to `src/engine-facts.browser.spec.ts`: S 1, S 3 (a, b, d), S 5, S 6, S 7, S 9 as they are; S 3 (c) with the two-frame read as its criterion and the same-task read recorded for Firefox; S 10/10 as the fact behind `'filling'` (the inline variants expected to fail in Firefox and WebKit, the filling variants to pass in the three). S 2 and S 4 wait for `channel-split.ts` at step 4/8. Then `src/spike/` is deleted.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 5/35, one fix round                                   | §3.1 as amended: in `bind.ts`, the two deferred entry points skip a source without a verb, report it, and still order the list and ask a waiting play again; `MotionFrames`, `UnreadMotion` and the "whole or not at all" rule in `define-motion.ts`, `readKeyframes` typed with `MotionFrames`; `reserved.motionNames` and `assertMotionName`, `reserved.names` back to its eight words. Tests: U6 and U7 as amended (§7.1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 7/35 (player)                                         | Added to `player.ts`: `holdKeyframe(element: MotionElement, keyframe: Keyframe): { cancel(): void }`, the one place a hold is created: the zero-duration, forwards-filling, persisted animation, or, without `Element.prototype.animate`, the inline write that `cancel()` removes. A handle of `playPlan`, and of a state tween, **cancels its animations after `finished` too** (they fill until then): a test reads `getAnimations()` empty after `cancel()` on a finished handle. `playPlan` takes `MotionFrames` and throws under the development checks for an empty list or a keyframe without a property. `liveEnd ends on the underlying value` reads the end only; a mid-way read after the class switch waits two frames.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 8/35 (registry a)                                     | The paste above. `a hold reaches its frame and leaves it as HOLD_MODE says`: 20 frames at 1.04; inline `scale` empty; `getAnimations()` is one registry animation (`playState` `finished`, `replaceState` `persisted`) and no `CSSTransition`; a variant with `transition: scale 200ms` on the `article` also counts `transitionrun` (zero), from the hover's start to twenty frames after the hold. New test `a higher claim cancels a lower hold`: a level 5 hold reached, then a level 7 hold: at every read at most one registry animation on `scale`, no jump; the level 7 release goes to 1.04 with a transition, then one hold. `a release returns to rest with no end keyframe` unchanged. Step 3's sentence becomes `ONE_ANIMATION`. `hold` and `release` take `{ atOnce }` (§3.8). **Controller, before Task 9/35**: this file in the three engines; a failure at the swap applies §3.4's written alternative (the finished transition kept as the hold). **Fix round after its review**: `handle.cancel()` stops now and leaves nothing (§3.4), with a test `cancel leaves nothing, at any moment` (during the transition, during the hold, during a return, above a covered state: no animation of the claim at the next read, `finished` is `'cancelled'`, the covered state held at once); `ClaimSource.order` and `compareClaims` on level, rank, start; a state claims and animates its last keyframe only, with the development report; `pause`, `play`, `seek` reach the running transition only and `reverse` does nothing. Notes kept: `atOnce` is all or nothing per property until step 4/8 (in its TSDoc); `handBackAim` breaks ties by level, then by what runs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 9/35 (registry b)                                     | `keep leaves the last keyframe as a kept frame`: the computed value, nothing inline, one finished registry animation; a hold on `x` above it cancels it and its release returns to `100px 0px` with a transition, then one hold. The exit's `'hold'` is the same hold at level 9. New test `a release shows what is under it at once`: a `release` play above a held state ends, and the state's frame is read at the next frame with one registry animation. I5 unchanged (the kept frame recorded as data, no hold under the exit). **Fix round after its review** (§3.4): kept data per channel, holding only what the last keyframe names, with the unnamed axis resolved when a hold or a target is built (test: a `{ y: 20 }` keep, a hover on `y` over it, a `{ x: 100 }` keep play, the hover released: `100px 20px`); a `null` in the last keyframe removes that channel's kept frame only (tests: `[{ x: 100 }, { x: null }]` leaves a kept `y`; `{ x: null }` alone removes a kept `x` at once); a covered play applies its `keep` as data at level 8 as at level 9, a play cancelled by its handle keeps nothing (both tested); the handle's outcome on a partial cover (`'finished'` when another property plays to its end, the `keep` of both landing); an event's keyframes completed against what is under it (test: an exit of `{ opacity: 0 }` above a kept `x: 100`, and one whose earlier keyframe alone names `x`: `x` reads 100 at every frame and after the hand-back, `expectNoJump`); `ClaimSource.owner` and `forget(owner)` (test: two owners keep on `x` and `y`, `forget` of one leaves the other's). **Second fix round**: removing a kept frame rebuilds the holds on its property with the stale axis read again (test: A keeps `y: 20`, B keeps `x: 100`, `forget(A)`: `100px 0px` at the next read, one registry animation, nothing inline; the same with `play({ y: null })`; and with a hover held over both, whose release then returns to `100px 0px`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 10/35 (registry c)                                    | `HOLD_ABOVE_DRIVER = 'filling'` only; `LIVE_END = true`. New tests: `an external claim above a hold cancels nothing` (a hold at level 5, then an external claim at level 8 whose animation is created after it: the hold's `replaceState` stays `persisted`; when that animation is cancelled the held value is read at the next frame); `a driver that stops shows a kept frame at once`; `a hand-back to a legacy inline value leaves its end keyframe out`. Also the rule on a cancel from outside (§3.4): `holdKeyframe` gains `onLost`; tests `a hold cancelled from outside cancels its claim` and `a transition cancelled from outside cancels its claim` (cancel through `element.getAnimations()`: `claims()` no longer lists it on that property, `finished` is `'cancelled'`, nothing is created again, a later `release()` does nothing, one development report); `settle` stays the layout engine's only path. **Fix round after its review** (§3.4, "What is not the registry's"): a state released, cancelled or forgotten while an external claim covers it has its hold cancelled with no return; a covered state shown before is held again at once, one never shown arrives with its transition (a legacy release and an event's end alike; X3); a state's transition that ends under a higher external animation is kept as the hold and swapped at that claim's release, its animations persisted at creation; a transition above an animation created again is settled in that task; `settle` finishes states' transitions and returns only (test: an entry at level 9 is still running after `settle`); one external claim per life of an animation, in the bridge's TSDoc; a driver that starts under a shown hold reads its base without it; an outside-cancelled kept hold removes both channels' kept frames; the outside-cancel tests assert `claims()`, and `finished` only where it had not settled. The bridge is exported from `index.ts`. Placement after the weight ruling: §6.4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 12/35, 13/35                                          | `attach` narrows `readMotion`'s result (§3.1, "Reading a motion"): a test `a motion with nothing to play attaches nothing and is reported once` for a layout motion and for `draw`, under a trigger and under `play()`. C3 as amended (§7.2): no inline assert; `detach()` cancels the hold. The states trigger passes `order` (the index in `state`) at level 4; `detach()` ends each claim by `handle.cancel()`, records removed first. Every claim and play of an attachment carries `owner` (the attachment); `detach()` is `forget(owner)`. Task 13/35 tests the `null` rule through `Attachment.play`. Placement: §6.4. **Task 13/35 adds the synchronous signal of §3.6** to the registry (`onSettle` in the options of `hold` and `play`, `outcome` on what they return; a registry test: a level 7 hold over a level 5 transition calls the first's `onSettle('cancelled')` before `hold` returns) and dispatches the manual play's events with it. `ClaimSource.motion` is accepted as Task 12/35 wrote it (§3.4). `paused` is a reserved trigger word (the model, §3.2). **Task 13/35 fix round** (§3.6, §3.8): the registry queues `onStart` and `onSettle` and drains the queue at the end of its outermost call, in a `finally`; a call made from a listener only appends; the triggers dispatch both events from the two callbacks and the `outcome` field is removed. Tests, each asserting the full list of events, the animations listed and the final value: a play chained from a natural `motion-end` (`start`, `end` `finished`, `start`, then `end`; one animation; `translate` at the chained value); a play chained from the `motion-end` of a takeover (`start`, `end` `cancelled`, `start`, `end` `cancelled`, `start`, then `end` `finished`); a `detach()` called from a `motion-end` handler; a handler that throws. The fade a reduced form adds ends on the element's own opacity and is released under `keep` (test: `{ x: 100 }` with `reduced: 'fade'` on an element at inline `opacity: 0.6` ends at computed 0.6, with `x` kept).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 14/35 (presence)                                      | P2 as amended; "an absent element at `attach`": the exit's last keyframe held at once (a hold, nothing inline); O1 and "once `hidden`" assert no animation as well as nothing inline. Placement: §6.4. Events through `onSettle` (§3.6): an exit over a manual play gives that play's `motion-end` `cancelled` before the exit's `motion-start`. Weight: the trigger stays in the engine, whose cap is 14 kB (§6.5). **Fix round after its review** (§3.5): a change of the presence's motion or options updates the binding in place, with no entry (test: `update({ presence: 'fade' })` on a shown element attached with `rise`: no `motion-start`, no animation, phase `rest`; then `setPresent(false)` exits with `fade`; the same change during an entry lets that entry finish with `rise`); the trigger calls `holdInert`, then writes the phase (test: a `focus` handler on the `restoreFocus` target does not read `exit`; the phase is `exit` when `setPresent(false)` has returned its promise); a backwards exit has no `delay` (test: `rise` with `delay: 200`: the exit's first frame already moves); `present` and `enterOnAttach` leave `TriggerRuntime` for `PresenceRuntime`, `present` read live. **Weight**: the engine is at 13.92 kB of 14. The in-place update replaces a release and a bind and should not add; if the round ends above 14 kB, the options view of `attachment.ts` becomes a plain copy first, and if that is not enough the figures per module come back to the designer.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 15b/35 (new, before 16/35 and 18/35)                  | One task for the two engine files, so that 16/35 and 18/35 touch neither and stay parallel. **Files**: `src/attachment.ts` (`registerBuiltInTrigger(name, trigger)`; the state binder takes its level from the name and gains the reduced path; the driver binder gains the reduced path), `src/claims.ts` (a state's start and its returns go through `stateTween()` when one is installed), `src/player.ts` (`delay` in the `StateTween` request), `src/attachment.browser.spec.ts` and `src/claims.browser.spec.ts` (cases appended). **Tests**: a defined state under the reduced policy holds and gives back at once, events `reduced: true` in the task; a defined driver under the policy creates no animation and starts at the current progress when it turns back; a state registered under the name `hover` claims at level 5; with a recording tween installed, a hold's start and its release each call it once per timing group, with `[current, target]` then `[current]`, and with none installed the animations are `playPlan`'s. **Controller**: the engine line; it must stay under 14.5 kB. **Added for Task 18/35** (in this task if it is still open, else in a fix round of it before 18/35 is closed): `DriverTrigger.range?` in `trigger.ts`, read by the driver binder; the fourth parameter of `drive` passed as `rangeStart` and `rangeEnd` (test: a driver with a `ViewTimeline` and the range `['entry 0%', 'entry 100%']` reads its first and last keyframe at the two ends of that range, where the engine has the timeline); `['scroll', 'view']` in `RESERVED_KINDS`. **Weight ruling** (§6.5): the engine's cap is 15.5 kB and its limit 15.0 kB; `EngineApi` gains `registerBuiltInTrigger`; `core-new`'s limit is 26.2 kB. The task is committed as it is. **Fix round for P8** (§3.5), in `attachment.ts`: the state binder creates no claim while the phase is `exit` and remembers the wish; the presence binder, when it enters, has the element's state bindings evaluated again. Tests: a defined state set during an exit creates nothing and dispatches nothing; shown again while still set, it reaches its frame after the entry, with `expectNoJump`; set then unset during the exit, nothing happens at the entry. The engine's limit follows the measure, under the 15.5 kB cap. **Group-4 fix round** (§3.5), in `attachment.ts` and `triggers/presence.ts`: the state binder that remembers a state watches the element's mark with a `MutationObserver` (`data-motion-phase`, `data-motion-presence`) and claims when the phase is no longer `exit`; `recheckStates` and the presence trigger's call to it are removed. Tests: the presence removed by `update` during its exit, the pointer still over: the hover reaches its frame with no second `pointerenter`; the same after `detach()` of the presence's attachment; a legacy presence that exits then enters with a new hover remembered; the observer is gone once the state has claimed or been unset (no claim on a later phase change).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 16/35 (hover, press)                                  | A1 and R1 as amended (§7.2): no inline `1.04`; under the reduced policy `getAnimations()` lists only finished holds, and nothing at the end. Placement: §6.4. Events through `onSettle` (§3.6); A4 asserts the takeover order across triggers (the hover's `motion-end` `cancelled` before the press's `motion-start`) and the four events of a hover activated and released in one task. **After the stop** (§3.2, §3.4): **Files**: create `src/triggers/hover.ts`, `src/triggers/press.ts`, `src/triggers/states.browser.spec.ts`; modify `src/press.ts` (the `keyboard` option), `src/state-entry.ts` (registers the two `StateTrigger`s). Not created: `src/state-tween.ts`; not touched: `attachment.ts`, `claims.ts`, `player.ts` (Task 15b/35). **Produces**: `hoverTrigger`, `pressTrigger`; no `springStateTween`, no `setStateTween` call: candidate A is the registry's own path. An added case: `press` on an SVG element starts by pointer and not by keyboard. `state-entry.ts` registers through `engineModule()` (or `loadEngine()` when it is not there yet) and imports types only from the engine's modules; `states` at most 2.0 kB (§6.5). **Fix round for P8**: the phase check leaves `triggers/hover.ts` and `triggers/press.ts` (the binder has it); P8 gains its second half: the pointer still over a card that is shown again lifts it once the entry has ended.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 18/35 (scroll)                                        | `VIEW_TIMELINE_LIVE_END` as pasted; a hover above the driver is the general hold. Placement: §6.4. **After the stop of 16/35** (§3.2): `scrollTrigger` is a `DriverTrigger` (`timeline` where the engine has `ViewTimeline` or `ScrollTimeline`, `watch` with the JavaScript measure otherwise) registered with `registerBuiltInTrigger('scroll', scrollTrigger)`; **Files**: `src/triggers/scroll.ts`, `src/scroll-progress.ts`, `src/driver-entry.ts`, its browser spec, `src/value-binding.ts` for the moved measure; not `attachment.ts` (Task 15b/35). The reduced path (R3) is the driver binder's, not the trigger's. **After its three points** (§3.2): `scrollTrigger.range` gives the range of §3.3 and the native timeline is used for every range and for a container, the JavaScript measure only where the engine has no timeline (the restriction to `cover` and `scroll` is removed, S3 compares both); a test `a reserved view kind refuses scroll, naming its owner`; `scroll-progress.ts` holds the document's measure alone and the driver's own measures stay in the `drivers` entry: `core` and `value` unchanged by this task. `driver-entry.ts` registers through `engineModule()` (or `loadEngine()`), with no import of `attachment.js`: the engine's line must show `dist/engine.js` alone; `drivers` at most 3.5 kB (§6.5).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 19/35                                                 | A7 as amended (the computed `-50% -2px`, nothing inline). A8 is the regression test of this verdict, in the three engines. C2 reads the kept axis from the kept frame's hold. **Fix with this task** (§3.1), in `claims.ts`: a claim that starts covered reads no base when it is recorded; it reads it at its arrival, after the stopping claim's animation is cancelled and before its own is created (through the existing `rebaseOn` if it fits). C1 as amended: `y` at rest within 0.5 px during the hover's arrival and its hold. A registry test beside it: a level 5 hold on `x` recorded under a level 8 play on `y` that is half-way, then the play released: the hold reads `8px 0px`. The engine's limit follows its measure, under the 15.5 kB cap. **Confirmed as fixed in `da525ccb`**: one timing per property in a return's plan (§3.4); the arrival read does not go through `rebaseOn`, which is for the removal of a kept frame and would rewrite the base of claims shown before; `playPlan`'s `carried` option (the values read before the cancel) is the form of "read before anything is cancelled"; a driver's base is read when its animation is created, after the holds above it are lifted (§3.4).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 20/35 (legacy)                                        | **As it stands after its stop, its measure and its review** (§3.4 point 3, §5.1, §5.2, §6.5). A legacy play above a hold cancels nothing (X2 passes by the persisted hold); at a legacy end the registry checks that the top claim's hold is still there and creates it again if it is not; **no kept frame is recorded** for what a legacy end leaves inline (X5 as amended). `claim-bridge.ts` is an engine module: `claimExternally` is `claimsOf(element).external(…)`, `claimLegacy` the same with the table `LEVEL_OF_VERB` typed on `ClaimingVerb` (both exported); no separate map, no `externalClaimsOf`, no `onExternalClaims`, no `registerSettler`, no `claim-levels.ts`; `settleClaims` is in `claims.ts`; `claims.ts` does not import the bridge. The core keeps one call in `bind.ts` and one in `continuous.ts`, `engineModule()?.claimLegacy(…)`, and the synchronous record of the kinds a new attachment takes (`kind-bindings.ts`, `attach.ts`), by which `bind.ts` refuses a legacy presence or scrub, by verb, with the two report wordings of §5.1. A refused second attachment takes no kind; a destroyed legacy binding is not restored; a legacy entry that enters at once claims nothing; a legacy play started before the engine lands is not claimed, the next one is; the hold above a restarting legacy loop is a known limit for the report. X3 may use a legacy entry of its own on `translate` and a defined state for its twin. Lines: `core` under 25 kB, `engine` under 16.95 kB, `continuous` 8.2 kB.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 21/35 (the mark, the layout tests)                    | **Amended scope** (§3.6, §6.5). **Out**: the write of `data-motion-phase` in `bind.ts`; the task no longer touches `bind.ts`. **P7, legacy half, rewritten**: a legacy presence writes `data-motion-presence` only (`entering`, `present`, `exiting`), `data-motion-phase` stays absent, and `presencePhaseOf(element)` returns `enter`, `rest`, `exit` at the three moments; the new half is unchanged. **In**: the readers go through `presencePhaseOf` (`layout/flush.ts` `isPresenceBusy`, `layout/scope.ts`, `shared-registry.ts`, `box.ts`, `scope-entry.ts`), because a new presence writes the new mark only and a reader of the old one would not see it; each is a comparison replaced by a call to a function the core already has, so the core's line must not move by more than a few bytes, and a reader that costs more is reported, not kept. **In**: `data-motion-phase` in `IGNORED_ATTRIBUTES` (it is the package's own word, which Task 22/35's detection relies on); the TSDoc of `box.ts`. **In, unchanged**: `src/layout-held-state.browser.spec.ts` with L1 to L3 as `it.fails`, the three observations kept in the test names or a comment (L1: `y` jumps at the flight's start; L2: the hover's entry cuts the flight; L3: a hover applied during a flight shows only at its end): the three defects of §3.9 are real, so nothing of §3.9 is dropped. **Order**: after the fix round of Task 20/35, which frees the core's bytes; the two no longer share a file, so they may be written in parallel, but they are committed and measured in that order.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 22/35, 25/35                                          | A3's four holds inherit A1's wording. Task 22/35: the HTML reading is the `attributes` entry, loaded by the scanner with the engine (§6.5). **Task 22/35 after its stop** (§3.10, §6.5). Names only, an exact observer. **Files**: `src/connect.ts` (the four built-in names as constants; the selector and the observer; `observe()` again when names are added; the loads; `attach`, `update` and `detach` from what `readAttributes` returns), `src/feature-loader.ts` (`whenEngine`, `loadAttributes` / `attributesModule` / `provideAttributes`; `EngineApi` gains `onTriggerDefined` and `resolveTrigger`), `src/html-attributes.ts` and `src/attributes-entry.ts` (the reader and its entry: these two names, not the plan's `html-triggers.ts`; `attributeNames()` and `readAttributes(element)`), `src/trigger.ts` (the `options` field of the three contracts), `src/attachment.ts` (the report of an undeclared option), `src/engine-entry.ts`, `vite.config.mts`, both export blocks of `package.json`, `scripts/package-exports.test.mjs`, `.size-limit.mjs`, `size-report.json`, the scanner's browser spec and U9. **Tests** beside the plan's: a change of `data-motion-scroll-range` is an `update`; a trigger defined after `connectMotion` is scanned and observed, with one of its declared options; an undeclared option is reported once; the scanner does not react to `data-motion-phase` or `data-motion-dragging` written by the package. **Lines**: `attributes` at most 1.3 kB; `core` on its 27 kB line, its bytes in the ledger. **As implemented, confirmed**: five start names (`presence-exit` with the four); `definedTriggers()` as the third member `EngineApi` gains, since `onTriggerDefined` does not replay; the report of an undeclared option is the reader's (`html-attributes.ts`), not `attachment.ts`'s; `restoreFocusOf` becomes `restoreTargetOf` in `focus.ts`, shared by the legacy scanner and the reader, behaviour unchanged; F1 as amended in §7.2. Lines: `attributes` 1.45 kB, `engine` cap 16.80 kB (line 16.35), `core-new` 26.35 kB. **Task 22/35 fix round after its review** (§3.10, §5.1): the scanner reads the starting attributes and records the kind before it binds the element's `data-motion` list, and `bind.ts`'s refusal does the rest (tests, in both orders of the two attributes and in the three engines: `<p data-motion="fade" data-motion-presence="rise">` keeps `rise` in its attribute, plays `rise`, binds no legacy presence and reports once; the same for `data-motion="parallax"` with `data-motion-scroll`; an attribute added to an element whose legacy presence is bound destroys it); no flash when the engine has landed and the attributes entry has not, and an idle scanner with both loaded is ready synchronously; the leak when an attribute and its element go in one batch; `whenEngine` returns its unsubscribe; one list of built-in names and the exports of §3.10; `attributeNames(defined)`; the test that cannot fail rewritten; the missing plan cases (A3, X1, X4, O3, O9, an exit alone, `hidden` toggled, an insertion before the entries land, an insertion into an empty scanner). **Task 25/35 after `24d92c42`** (§3.3, §7.2): O8 and X4 say one animation per timing group; `binding(trigger)` is undefined until the trigger is bound, and its TSDoc says so (Task 31/35, in the core's `Attachment.binding` and in `useMotion.ts`); accepted: the fixture imports `@udixio/motion/engine` statically, `lift` is given in the object form, and X4's report is asserted only in a build that has the development checks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 26/35 (Svelte hydration)                              | **§6.5 wins over the plan**: `inserted.ts` is an entry of its own and is **not** exported from `index.ts`. **Files**: `packages/motion/src/inserted.ts` and its unit spec (as planned); `vite.config.mts` (the entry `inserted: 'src/inserted.ts'`); both export blocks of `package.json` (`./inserted`); `scripts/package-exports.test.mjs`; `.size-limit.mjs` and `size-report.json` (a line `inserted`: `dist/inserted.js`, measured whole like the older lines; its limit is its first measure plus 5 %, at most 0.4 kB); `apps/doc/scripts/motion-api.groups.mjs` (the two functions under their entry); the Svelte adapter imports `watchInsertions` and `insertedByScript` from `@udixio/motion/inserted`. Not touched: `index.ts`. **Controller**: `core` unchanged by this task, to the byte. **After `218b4862`** (§3.7, §6.5): the `inserted` line's cap is 0.45 kB, measured whole; one change: `insertedByScript` is true for an element that is not connected (a unit test, and an O5 case: a component attached while its subtree is detached, then inserted, plays its entry); `settled: undefined` for an inserted element is accepted. **Fix round after its review** (§3.7): the pending records are dropped as page content when the document stops loading (a browser test with a blocking script that calls `watchInsertions` during the parsing: the server element is not inserted); the ancestor walk crosses a shadow root, and an element in a shadow tree counts as inserted (unit tests for both; the test of the root uses `'host' in root`, not `instanceof`); the `inserted` line's limit follows its measure, at most 0.5 kB.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 23/35                                                 | **After its stop** (§3.3): `inspect` and `revert` use `engineModule()?.attachmentsOf(element)`; nothing is added to `Attachment` or to `attach.ts`. **Files**: `src/scope-entry.ts`, `src/attachment.ts` (`attachmentsOf`, `AttachedView`), `src/claims.ts` (`owner` on `ClaimView`), `src/feature-loader.ts` (the type of `EngineApi`), `src/engine-entry.ts` (the export), `src/index.ts` (the types), `scripts/package-exports.test.mjs` (`ENGINE_VALUES`), the scope's browser spec. `inspect` lists each attachment's triggers and its claims per channel, by `owner`, with their level and which is the top; **`revert` detaches** (this replaces the earlier wording of this row, which said `forget`: `forget` alone would leave the triggers and their listeners); its test asserts nothing inline, no animation, no mark and no listener (a later pointer event changes nothing). **Controller**: `core` unchanged, `scope` within its 0.5 kB, `engine` under its cap. **After `b3875a3b`** (§3.3): the engine's function is renamed `attachedViewsOf` (in `attachment.ts`, `EngineApi`, `engine-entry.ts`, `ENGINE_VALUES`, the API groups); `AttachedView` carries `attachment` and loses `detach`; the main entry exports the facade's `attachmentsOf` again; `revert` detaches through the facade's list, so it also covers an attachment the engine has not bound yet (a test: `revert` before the engine lands, then the landing binds nothing). The serialisable report is accepted. **Controller**: `core` must stay under 25 kB with the export restored (it was there before `b3875a3b`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 24/35 (React, jsdom)                                  | The jsdom tests see holds inline, through the player's fallback; they assert nothing about animations. **After `38375fed`** (§3.11): the events of a component are on its wrapper, as implemented (the spec is amended, not the code); `state`, `settled`, `shared` and `paused` in the object form are kept and documented as the legacy options; **one fix**: `play(source)` on an element with no trigger attaches it with an empty description and returns the handle, instead of `undefined` (tests: a `<Motion>` with no trigger prop, `motionRef.current.play('lift')` returns a handle that finishes and the element ends at the kept frame; an element that never calls it has no attachment and `engineModule()` stays undefined; unmount detaches it). **Fix round after its review** (§3.7, §3.11): the attachment's lifetime is the element's and the legacy binding's is its own (tests: `name` changed during a held hover: the hold stays, no `motion-end`, the same `Attachment`; `shared` changed during an exit: the exit finishes); a presence added by a later render plays no entry, on a hydrated element and on a client-mounted one (the rule is the engine's: `attachment.ts` gives a presence added by `update` no entry; a registry-side test beside the React one); one exported type for the manual play's options, the core's, reused by React; `UseMotionTriggers` exported; the T6 type errors fixed. **Task 24b/35, mechanical, no task review** (§3.11): the React prop `step` of `<Motion>` and of `useMotion` becomes `sequenceStep`; **Files**: `packages/ui-react` (`Motion.tsx`, `hooks/useMotion.ts`, their types and tests), and every use in `apps/doc` (grep `step=` on `<Motion` and the sequences examples, React only; nothing type-checks `apps/doc`, so the throwaway-tsconfig sweep is run); a test: `<Motion as={TextField} step={5}>` passes `step` to the field and `sequenceStep="title"` names the step.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 27/35 (layout)                                        | §3.9 as amended: the hold applied at once while flying is persisted and seen when the flight ends; L2 and L4 read it in the frame after the flight. The layout reaches the registry by `engineModule()?.settleClaims(…)` (§3.9, §5.1), not by a core module. **Fix round after the diagnosis** (§3.9): `retarget(element, change?)` in `layout.ts` and `layout/flush.ts` (read position and velocity, stop the flight, run `change`, measure, replan), called by the registry with its at-once hold or release as `change`; `settle` swaps to the hold before it returns (`claims.ts`); the provider's optional start time (`providers/waapi.ts`) passed by a replanned flight; the harness compares by timeline time, with wider cards; **L2, L3 and L4 take the retargeted twin of §3.9 as their reference**, not the state played alone; the docs sentence goes to Task 31/35. **Controller**: `layout` within its +0.5 kB, `engine` under its cap, the provider's bytes on the `core` line recorded in the ledger. **After `07049bbf` and `5ec18971`** (§3.9): the three windows of L3b and L4d are accepted; the velocity of a running transition is not carried into a flight at this step, and is decided with question 3 (Task 35/35, part 2/4, if C is picked). Ledger: `core` 25 008 B, `engine` 16 042 B, `layout` 14 189 B. **Fix round after its review** (§3.9): every at-once change of the registry on a flying element is the `change` of a `retarget` (tests: a hover cancelled, a `detach()`, an `update` that replaces the state and a kept frame removed, each during a flight: the flight ends at the new rest with `expectNoJump`); the mechanical items the controller listed (the guards of `retarget` and `isFlying`, `startTime`, the cross-realm test, one shared constant for the four channels, and their tests). A state on a child carried by a flying parent is not in this step. The `engine` and `layout` limits follow their measure, under their caps (16.95 kB; `layout` at most +0.5 kB on its 14.1). **After `258a4b44`**: `layout` measures 14 228 B and its line is **14.25 kB**. §6.3 lets that ceiling move by at most 0.5 kB from its 14.1 kB, with the measure, so it is inside the allowance (which is on the ceiling, not on the figure the task started from); no sum applies to it. Follow-up, mechanical: `startTime?: CSSNumberish` in `contract.ts`, without `                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | null`(absent is`undefined`). |
| 29/35 (tweens B and C)                                | `StateTween` may return `undefined` to decline, and the registry then plays by its own path (§3.4, §9.2): **Files** also `src/player.ts` (the type) and `src/claims.ts` (the fallback), with a registry test (a tween that declines for one element and answers for another). The fixture exports `jsSpringTween`, `sampledSpringTween` and one tween for the page that gives each to its card and declines for the rest. No `springStateTween`. **After `6b0351b1`** (§3.4, §9.2): `stepSpring` and `SpringState` exported from `gesture-entry.ts` (and `scripts/package-exports.test.mjs`); `playPlan`'s handle keeps its `currentTime` at `cancel()` (a test in `player.browser.spec.ts`), and the two fixture tweens freeze time and velocity in theirs; C samples at 60 per second of real time, bounded by a named constant. **The fixture's own tests do not live in `packages/motion`**: `tsconfig.spec.json` keeps its `rootDir`, and a package's tests do not import an app. They are `apps/doc/tests/motion-step3-demo.browser.test.mjs` cases, written with Task 33/35 on the page's spring section (C keeps at least 0.9 of the velocity at the interruption at speeds 1 and 4; B keeps it; A restarts near zero). Task 29/35 commits the tweens and, in `packages/motion`, only the registry's tests. **After `38fd97f0` and `d811a74d`** (§9.2): the threshold "at least 0.9 of the velocity before" is withdrawn, since the spring itself cannot show it through a 60 Hz read; the measure is "kept" against the analytic continuation. The fixture exports the function that gives that continuation's velocity, for the page and its test.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 31/35 (docs)                                          | The three cost sentences of §8; the manifest's `reserved.motionNames` in the regenerated copies. The sentence of §5.1 on a legacy loop or scrub started before the engine loaded. The sentence of §3.9 on a state that changes during a layout move.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 32/35 to 34/35 (the demo)                             | The visual design is §9.6: paste it whole in the three briefs. 32/35: the frame, the head, the bar, the section head, section 1/4. 33/35: section 2/4. 34/35: sections 3/4 and 4/4, and the look pass. 33/35's test on the spring section: "Kept" is at least 0.9 for C and 0.7 for B, and under 0.2 for A, at speeds 1 and 4; three figures per card (§9.6). **32/35 fix round, before 33/35** (§9.6, "Corrections after the first build"): the bar in two rows on `bg-surface`, the tabs not scrolling; the list as a scrolling pane (five cards, `h-80`, the fade, the hint); the banded image; the HTML and React tabs as the head of the pane at 375 px; the source behind "Show source", never cut, not wrapped; the live line with its "Registry" label; screenshots again at a 1280 px and a 375 px viewport, light and dark, looked at before 33/35 starts. **34/35's look pass also applies the rulings after `e5b89272`** (§9.6): nearest frame kept; "Kept" with "≈" and its line under 50 frames per second; one reduced-motion line across the grid; the controls of 2/4 and 4/4 on a `bg-surface` strip.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 35/35, part 1/4 (the scale on the old path)           | §5.3, after `3afea99c` and `46f88b2a`. **Fix round 1/1**: old-path delays follow the scale, where they are computed: `delaysOf` (`stagger.ts`), `cascadeOf` and the `at` token of `startOf` (`sequence.ts`) by `timeScaleIn` of the style that gives the tokens, and the `delay` of `animateStyle` (`animate.ts`); `startRoutedMotion` is not touched (its `delay` is real time) and `staggerStep` / `staggerCap` stay raw. Tests of §5.3 in `stagger.browser.spec.ts`, `sequence.browser.spec.ts`, `animate.browser.spec.ts`. The README ("Document motion scale", the stagger and sequence sections) and the docs pages that describe the scale say durations and delays. **A scale of 0 starts no scrub: confirmed, no change.**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 35/35, part 2/4 (the tween that ships), fix round 1/1 | §9.2, "After gate 2/3", pasted whole in the brief, with §3.4's contract of a `StateTween` and §3.9's amended bullet. **Order**: S 11/11 first (done: `rotate` and `opacity` live ends decline, §9.2 point 4), then the sampler, the tween, the slot, the settle, the tests, the docs. **Files**: `src/spring-samples.ts` (new) and `src/spring-samples.spec.ts`; `src/state-tween.ts`, `src/state-tween.spec.ts` (Node), `src/state-tween.browser.spec.ts`; `src/layout/flight.ts` (the shared sampler); `src/contract.ts` (`velocity.components`); `src/tokens.ts` and `src/index.ts` (`schemeOf`); `src/player.ts`, `src/engine-entry.ts`, `src/feature-loader.ts` (`setStateTween(null)`, `defaultStateTween`, the return of `settleClaims`); `src/state-entry.ts` (the exports of point 7, `defaultStateTween`); `src/claims.ts` (`settle` returns the velocities); `src/layout/flush.ts` (the flight takes them); `scripts/package-exports.test.mjs`; `apps/doc/src/examples/react/motion-fixture-step3-tweens.ts`; `README.md`; the "Hover and press" page and the regenerated API data of `apps/doc`; `size-report.json`. **Mechanical, with no decision**: a non-finite or zero input declines; the handle's velocity during a delay, paused, after `reverse`, after `play` clears nothing frozen, and after a cancel from outside (a `null` current time); trailing newlines. **Tests.** Node: `readSpringValue` and `springEndsOf` on the table's four properties, the units and the refusals; `springSampleCount` (the bounds, a scale of 0, negative and `NaN` give 1, `seconds` 0, a scale of 64, the same count per second of the spring at 0.25 and at 1); the first-frame velocity of the samples at scales 0.05, 0.25, 1, 4, 16 and 64, aligned and half a segment off (point 2). **After `0877f1c0`** (§9.2 point 2): `MIN_SAMPLED_SCALE = 4` (2 failed the quarter-segment case for `spring.default.spatial` at scale 0.25: 0.879; at 4 the worst case is 0.908 [Test], `270e56dc`) in `spring-samples.ts` (exported with the other constants), the Node test at scales 0.05, 0.25, 1, 2, 4, 16 and 64 with the three alignments, the constant doubled if it fails; the layout's `flush` timed at scales 1 and 8; the decline of a zero scale and of more than two keyframes or a foreign `offset` stay as implemented, each with its decline test. Browser, `state-tween.browser.spec.ts`: each decline path on a real element ends on candidate A (one animation whose easing is `linear(…)`); from equals to finishes at the next frame with a hold; the handle's velocity in the five cases above. `states.browser.spec.ts`: Kept for a lift and for two axes of scale; the chain of point 3 at speeds 1 and 4; hover, leave, hover, leave with no jump and nothing inline at the end; a rest that a class changes during a return is followed within two frames and ended on with no step, for `translate` and `scale`; a return above a sought lower animation follows it; a return to rest of `rotate` and of `opacity` (a dimming state included) is one animation whose easing is `linear(…)` with no `composite: 'add'`, follows a rest that changes, and their arrival interrupted at 40 % keeps its velocity (two keyframes). `states-interruption.browser.spec.ts`: the twin's docstring only. `claims.browser.spec.ts`: `settle` returns the velocity of a tweened transition per channel and nothing for a declined one. `layout-held-state.browser.spec.ts`: L3b and L4d over one window (point 5). `feature-loader.cold-states.browser.spec.ts`: `setStateTween(null)` before the load is kept and a hover then plays candidate A; a tween set before the load is kept; a cancel from outside with the entry loaded cancels the claim and reports once (§3.4). The demo's suite (`motion-step3-demo.browser.test.mjs`) is run again: C at least 0.9, B at least 0.7, A under 0.2. **Docs** (§8): "A hover or a press that is interrupted keeps its velocity: on `translate`, `scale`, `rotate` and `opacity`, with a spring timing, its transition is the spring itself. A curve timing and any other property start again from rest velocity, and so does the return to rest of `rotate` and `opacity`."; "`setStateTween(null)` plays every state with the easing of its spring, with no velocity kept."; the README's section on states says the same and names the exports of `@udixio/motion/states`. **Weight**: reported for `states`, `layout`, `engine` and `core`; an alert, not a gate. |
| 35/35, part 3/4 (the pages that teach the writing)    | **The progress trace** (§8.1): `ProgressTrace.tsx`, `traceGeometry.ts`, `ElementTrace.tsx` and `SpringTrace.tsx` in `apps/doc/src/components/motion/`, with the props, sizes, tokens, constants and sentences of §8.1 pasted whole in the brief. Two traces and no more: one `ElementTrace` in "Hover and press" (the section that says what a state is, React and HTML readings), one `SpringTrace` on Tokens ("Which spring to use", before the table); none on Presence, Scroll, Accessibility and Troubleshooting. The fixture's `Trace` is deleted for `ProgressTrace` with `size="compact"`, guides at 1/4 and 3/4, `stroke-outline`; the demo's suite is run again. `overshoot` moves from `_tokens.astro` to `traceGeometry.ts`. Tests: §8.1. Looked at in light and dark, with reduced motion on, at 1280 and 375 px.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

---

## 5. C3: the old bindings during the coexistence

### 5.1 One element, both sides

- **A legacy binding claims, it does not animate through the registry.** Its code (`playMotion`, `startScrub`, the
  loop) is not rewritten. While it plays it holds an **external claim** on the properties it writes:

  | Legacy verb           | Level | From                                                   | Until                                                                  |
  | --------------------- | ----- | ------------------------------------------------------ | ---------------------------------------------------------------------- |
  | `appear`, `disappear` | 9     | each entry or exit starts                              | it ends (an exit: until the element is hidden, removed or shown again) |
  | `emphasize`           | 8     | each play                                              | it ends                                                                |
  | `reveal`              | 8     | it waits out of view in its first frame, and each play | it ends                                                                |
  | `scrub`, `loop`       | 3     | its animation is created                               | its animation is cancelled                                             |
  | `layout`              | none  |                                                        | the layout is apart (§3.9)                                             |

- **A legacy claim holds whole properties**: both channels of `translate` and of `scale` (§4.2).
- **The legacy claims are kept in the core, and the registry takes them when the engine lands** [Design; §6.6].
  A legacy play claims whenever it starts, with or without the engine: the claim is a fact of the old binding, and
  the old binding is in the core. (Until 2026-11-29 the core only called `engineModule()?.claimLegacy(…)`, so a play
  that started before the engine was never claimed; that loss is withdrawn.)
  - **`legacy-claims.ts`, a module of the core** (it imports no module of the engine):

    ```ts
    /** The verbs that claim. `layout` is not one of them. */
    type ClaimingVerb =
      'appear' | 'disappear' | 'emphasize' | 'reveal' | 'scrub' | 'loop';
    /** What a legacy play gives its claim: its motion's name, its handle, the animations it runs now. */
    interface LegacyPlay {
      readonly name?: string;
      readonly handle?: MotionHandle;
      readonly animations?: () => readonly Animation[];
    }
    /** What the engine gives the core: the claim of a verb in the registry of an element, and its release. */
    type LegacyClaimer = (
      element: MotionElement,
      verb: ClaimingVerb,
      properties: readonly string[],
      play: Pick<LegacyPlay, 'name' | 'animations'>,
    ) => () => void;
    /** Claims what a legacy binding writes, until the returned release, or the end of `play.handle`. */
    function claimLegacy(
      element: MotionElement,
      verb: ClaimingVerb,
      properties: readonly string[],
      play?: LegacyPlay,
    ): () => void;
    /** Called by the engine entry, once: hands every live claim to the registry, then every later one at its call. */
    function adoptLegacyClaims(claimer: LegacyClaimer): void;
    ```

  - `claimLegacy` **never loads the engine**: a page of the old model alone keeps its claims in the core for its
    whole life and downloads nothing for them. With the engine adopted it calls the claimer at once; before, it
    records the claim in a `Set` of the claims still live, which a claim leaves at its release (the binding's call,
    or `play.handle.finished`). The release it returns is the same function in both cases and may be called twice.
    No weak reference is needed: a record lives as long as the play it stands for, and a legacy binding that claims
    is released when it plays again or is destroyed.
  - `adoptLegacyClaims` calls the claimer for each live record, **in the order the claims were made**, keeps each
    release in its record, empties the set and keeps the claimer for the calls that follow. A second call replaces
    nothing and reports in development.
  - **`engine-entry.ts` calls `adoptLegacyClaims(legacyClaimer)` before `provideEngine(api)`.** The order is the
    design: when the first waiter of `whenEngine` runs and when `attach` binds what waited, the registry already
    lists every legacy claim, so a new claim under one is covered as §3.4 says. It is then exactly as if the claim
    had been made in the registry when the play started: no claim of the new model can exist before the engine, and
    every legacy animation was created before any animation of the registry, which is the order §3.4 expects of an
    external claim that was there first. An order left to the list of waiters would not guarantee it.
  - `claim-bridge.ts` stays a module of the engine, and **one door**: `claimExternally(element, source,
properties, animations?)` is the public function for whoever animates outside the registry. It is
    `claimsOf(element).external(…)` and nothing more: the registry of an element is where its external claims are
    kept, and `claimsOf(element).claims()` lists them. The bridge also holds `LEVEL_OF_VERB`, the table typed on
    the six verbs (`layout` is not a key, so nothing falls through to a level), and `legacyClaimer`, the
    `LegacyClaimer` it hands over: `claimExternally` with the source `{ level: LEVEL_OF_VERB[verb], name:
'legacy:' + verb, motion: play.name }`. The levels stay in the engine, with `CLAIM_LEVELS`: the core records a
    verb and never a level. The bridge imports `claims.ts`; `claims.ts` imports nothing of the bridge.
  - **Exports**: `claimLegacy`, `adoptLegacyClaims` and the three types from the main entry; `claimExternally`,
    `LEVEL_OF_VERB`, `legacyClaimer` and `settleClaims` from `@udixio/motion/engine`. `claimLegacy` is no longer
    an export of the engine entry nor a member of `EngineApi`: one name is one function (§3.3). `bind.ts` and
    `continuous.ts` import it from `legacy-claims.ts` and call it where they called `engineModule()?.claimLegacy`.
  - `settleClaims` for the layout (§3.9) is still reached through `engineModule()`: before the engine there is no
    transition of the registry to settle.
  - **Nothing is lost any more, and the docs lose the sentence that said so** (the "Loading and weight" page and the
    README: "A legacy loop or scrub that started before the engine loaded is not arbitrated…").
- What the registry does with an external claim: a new claim under it is covered (§3.4); a new claim above it animates
  from the current value, and its animation, created later, is the one seen; a hold above a legacy `scrub` or `loop`
  on the same property is created again above it each time the legacy animation is; a hold that a legacy play starts
  above is not cancelled: it stays under that play, persisted, and is seen again when the play ends (§3.4).
- **A trigger given both ways.** The new one wins, in the core, for every entry point:
  - `presence` and a legacy presence (`appear`, `disappear`) on one element: the legacy one is not bound, or is
    destroyed if it was bound first; development reports it once per element, naming both.
  - `scroll` and a legacy `scrub`: the same.
  - `hover` and `press` have no legacy equivalent.
  - **How each side knows the other, while the engine may still be loading** [Design; the stop of Task 20/35]. The
    record is in the core and is written synchronously: `attach` notes, in `kind-bindings.ts`, the kinds its
    description takes on the element (`presence` for a presence, `view` for a scroll) in the task of the call, before
    the engine lands, and removes them at `detach` and when an `update` drops the trigger.
    - Forward: `bind.ts` reads the record and does not bind a legacy presence or a legacy scrub whose kind is taken.
      The refusal is `bind.ts`'s, so `continuous.ts` is never asked.
    - Reverse: `attach` destroys the legacy binding of that kind already on the element, found through the same
      module, as a reservation is.
    - One development report per element, naming both where both have a name:
      `[@udixio/motion] "fade" ignored: this element has a presence trigger ("rise"), which takes the place of a legacy presence.`
      and `[@udixio/motion] "parallax" ignored: this element has a scroll trigger ("drift"), which takes the place of a legacy scrub.`
      The parenthesis is left out when the new motion is an inline spec.
- **In HTML the kind is taken when the attribute is seen, before anything legacy is bound on the element** [Design;
  review of task 22/35]. The scanner attaches a new trigger only when its two entries have landed, and until then
  nothing had taken the kind: a legacy presence listed in `data-motion` was bound first and wrote its old mark into
  `data-motion-presence`, over the author's motion name, so the new presence was lost without a word. So:
  - for each element, the scanner reads the starting attributes **first**, and writes the record of
    `kind-bindings.ts` at once for a `data-motion-presence` whose value is not one of the three old marks, for a
    `data-motion-presence-exit`, and for a `data-motion-scroll`; it removes it when the attribute goes and nothing
    attached holds the kind;
  - only then does it bind the element's `data-motion` list. `bind.ts` refuses the legacy presence or scrub by the
    record it already reads, with the report of this section: one mechanism, in every order (the attribute before
    the list, the list before the attribute, a name defined later, a `motion()` called by the page);
  - a legacy presence that is refused writes no mark, so the author's value is never overwritten.
  - **The shared name holds until step 5/8 on these three facts**: an element has one presence (the new one wins);
    the three old values are reserved motion names, so the scanner never reads a mark as a trigger; and a legacy
    presence only ever writes on an element where it is bound. Case X4 covers both orders in HTML.
- **The record of a kind follows what is attached, not what was asked.** A second attachment that names a trigger
  the element already holds attaches nothing for it (§3.3, case O7) and takes no kind; it is tried again only at its
  own next `update`. So when the first attachment drops its presence, no presence is attached, the record is empty,
  and a legacy presence may bind: that is consistent, and nothing is re-evaluated at the drop.
- **A legacy binding that a new trigger refused or destroyed does not come back** when that trigger is detached. The
  page that wants it binds it again (`motion()`, or the scanner at the next change of `data-motion`), as after any
  `destroy`. Restoring it would need the core to keep what it destroyed.
- **The refusal is by verb, not by kind**: a new `presence` refuses `appear` and `disappear`; a new `scroll` refuses
  `scrub` only. A legacy `reveal` is an event (level 8) and lives beside a `scroll`, arbitrated by the levels.
- **A legacy entry that enters at once** (content already there: an inline write and no play) makes no claim and
  leaves no kept frame: nothing played, and what it wrote is the element's own style.
- **Not done at this step: a hold above a legacy loop that starts again.** The WAAPI provider's handle does not give
  its `Animation`, so the registry cannot tell that a legacy loop was created again (out of view and back, the policy
  turning) and does not create its hold again above it: a state held on the property a legacy loop animates is hidden
  from that restart until the state changes. It needs a change of the old provider for one combination (a new state
  and a legacy loop on the same property of one element), and the legacy loop goes at the end of step 5/8, where the
  new `loop` is the registry's own driver and has the rule of §3.4. Written in the step's report as a known limit.
- The old check "one motion of each kind, the first listed" stays, for legacy bindings only.

### 5.2 What a legacy binding leaves at its end

**Today's rule, unchanged until the end of step 5/8**: `restingFields`. The neutral values are given back to the
stylesheet (opacity 1, x and y 0, scale 1, rotate 0, a drawn shape) and a value that is not neutral stays inline
[Doc: `play.ts`]. Not the new `release`. [Design]

- Why: the Angular and Svelte adapters and their tests stay on the old path until step 5/8; the Troubleshooting page
  documents the rule; step 3/8 only adds. One element can show both rules side by side (a legacy emphasis and a new
  presence): each is the rule of its writing, and the docs of the slice say so in one sentence.
- **In the registry's terms** [amended after the review of task 20/35]. When a legacy play ends, its release runs
  after the legacy code has written and released its inline values (the bridge reacts to the handle's `finished`
  after `playMotion` has, later in the same microtask checkpoint, before any paint [Doc: MDN, microtask guide]). The
  registry then, for each property the claim held:
  - if a new claim is the top there, checks that its hold is still there (a legacy release removes inline values
    only, so a persisted hold survives it) and creates it again if it is not, or starts the arrival of a covered
    state from the current value (§3.4);
  - else does nothing. **What the legacy play left inline is not recorded as a kept frame.** There is one source of
    truth for it, the element's `style`: it is what the old path actually wrote (under a scale of 0.5, under reduced
    motion, at a show-again, at the next play), which a copy of the last keyframe is not. The registry needs no copy:
    a base is read from the computed style, which includes it, and a return over it leaves its end keyframe out.
    Nothing is to forget when the legacy binding plays again or is destroyed.
- The removal of `restingFields` and of this subsection is part of the single removal task that ends step 5/8.

### 5.3 The amplitude, and the step where it goes

- **The new path never has it** (§3.1): from its first task it multiplies durations and delays only.
- **The old path loses it at step 3/8, in its last task, after gate 2/3** (§10). Until then the old path is untouched,
  which is what lets the demo show the same entry under each rule with shipped code, not a mock-up (§9.4).
- That task, if the maintainer confirms the rule (question 2): `playMotion`, `bind.ts` (`writeFrame`, `playEntry`),
  `continuous.ts` (the loop) and `scroll.ts` (the scrub) stop calling `amplitudeOf` and `distanceScaleOf`;
  `motionScaleIn` loses its upper bound and `startRoutedMotion` its refusal of a scale above 1 [Doc:
  `motion-style.ts`, `timing-integration.ts`]; the layout flight reads the same unbounded scale. `amplitudeOf` and
  `distanceScaleOf` stay exported, with a TSDoc line that says they are no longer called and go at the end of step
  5/8.
- The tests concerned, each read with the code it tests: in `packages/motion/src`, `scrub.browser.spec.ts` ("scales
  the distance of its keyframes by --udx-motion-scale"), `loop.browser.spec.ts`, `play.browser.spec.ts`,
  `bind.browser.spec.ts`, `fallbacks.browser.spec.ts`: an assertion on a scaled distance becomes the full distance;
  an assertion that only slows or stops a motion stays. `amplitude.spec.ts` stays (the function still exists).
  `animate.browser.spec.ts`, `curve-tokens.browser.spec.ts`, `motion-css.browser.spec.ts` and the Search, Switch and
  Slider specs of core, the adapters and tailwind assert durations and are not touched [Doc: grep of
  `udx-motion-scale` in the spec files, 2026-11-28]. The README's "Document motion scale" and Loop sections and the
  docs pages that describe the scale are rewritten in the same task.
- **Delays follow the scale on the old path too, in this task, not at step 4/8** [Design] (the model, §3.1.2: "a
  `delay`, the delays of a cascade and its cap, the offsets of a sequence"). Since `3afea99c` a sequence is half
  scaled: a step without `at` starts at the end of the steps before, which is a scaled duration, while an `at`
  token and a cascade are raw [Doc: `sequence.ts`, `end = delay + handle.duration`]. At 0.5 a cascade keeps its
  rhythm under motions twice as short, and at 10 it collapses into one start, which is the case the unbounded scale
  exists for. The delay is scaled **where it is computed, never in `startRoutedMotion`**, whose `delay` is real time
  as the new plan's is (§3.1): scaling it there would scale a sequence's ends twice. `delaysOf` (`stagger.ts`) and
  `cascadeOf` (`sequence.ts`) multiply the step and the cap, and `startOf` (`sequence.ts`) the offset of an `at`
  token, by `timeScaleIn` of the style they already read the tokens from; `animateStyle` multiplies its `delay`
  as it does its duration. `staggerStep` and `staggerCap` stay the raw readers of the tokens. Tests: at 0.5 and at
  2, the delay of the second member of a cascade, the start of a step placed by an `at` token, the cap, and the
  `delay` of `animateStyle`, each read from `handle.delay`; at 1 nothing changes.
- **A scale of 0 starts no scrub: confirmed** [Design]. The scroll is the time of a scrub, so no scale between 0 and 1
  or above changes it; 0 is not a speed but "no motion", and the reduced form of a driver is `none` (the model,
  §3.1.2, "0 still turns it off"; `reduced-form.ts`): the element stays in its stylesheet state, as under
  `--udx-motion: none` and as a new `scroll` trigger does. A scrub that followed the scroll at 0 would be the one
  motion left on a page whose author turned motion off.
- If the maintainer prefers the amplitude: the task is the inverse one (the model, §7.8), and the new reader gains the
  amplitude for the shorthands only. It goes back to the designer first.

---

## 6. C4: the weight of a core that carries both models

**Read §6.6 first.** Since the maintainer's decision of 2026-11-29 the weight is an alert and never a constraint: every
ceiling, cap and sum of §6.2 to §6.5, and every rule there that stops a task or moves code for a figure, is retired.
Those sections stay as the record of the measures and of where the code is.

### 6.1 The measure today

`core` weighs 21.16 kB gzipped for a ceiling of 25 kB: 3.84 kB are free. `layout` 13.34 of 14.1; `continuous` 7.70
of 8.1; `scope` 2.53 of 2.7; `presets` 2.24 of 2.4 [Doc: `size-report.json`, `.size-limit.json`]. The `core` line
measures everything `dist/index.js` exports, without the six lazy chunks.

### 6.2 The budget: the measure, and the engine entry

**Read with §6.5**, which corrects how the lazy lines are measured and moves `defineTrigger` and `readMotion` to the engine.

**The estimate of revision 2 was wrong by half, and its planned ceiling of 27 kB is withdrawn** [Design; weight
ruling of 2026-11-28]. After Task 10/35 the core measures **29.64 kB** [Test: `size-report.json`], with `attach`, the
presence trigger, `defineTrigger` and the scanner's attributes still to come: near 33 kB if nothing moved [Hyp].
Measured alone (minified, gzipped, not bundled): `claims.ts` 4.85 kB, `define-motion.ts` 2.29, `keyframes.ts` 1.44,
`player.ts` 1.43, `timing-plan.ts` 0.70, `reduced-form.ts` 0.48, `axis-base.ts` 0.40, `events.ts` 0.16 [Test].

**The decision: the core is what a page needs before anything moves; the engine is what moves it.** The registry,
the player and everything that turns a motion into animations go into one entry, **`engine`**
(`@udixio/motion/engine`, `dist/engine.js`), loaded the first time a trigger of the new model is attached. A page
that uses the old model only pays nothing for the new one, and the `core` line **stays at 25 kB**: it is not raised
at this step.

| Entry                 | Holds                                                                                                                                                                                                                                                                                                                                                                                       | Figure                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `core`                | `defineMotion` and `readMotion` (with `readKeyframes`); `trigger.ts` (the contracts' types, `defineTrigger`, the trigger definitions, the reserved names); the facade of `attach` (`attach`, `Attachment`, `getBinding`, the wait for the engine); `presence-state.ts`; `claim-bridge.ts`; `inserted.ts`; the scanner's detection of `data-motion-<trigger>`; `loadEngine` / `engineModule` | 21.16 kB before the step; expected 24 to 25 kB [Hyp]; ceiling 25 kB |
| `engine` (new, lazy)  | `claims.ts`, `player.ts`, `axis-base.ts`, the plan of `timing-plan.ts`, `reduced-form.ts`, the channels and the WAAPI keyframes of `keyframes.ts`, `events.ts`, `attachment.ts` (bindings, `update`, the manual play, the reduced following, late names, boxless), `triggers/presence.ts`, `html-attributes.ts`                                                                             | expected near 11 kB [Hyp]; ceiling from its first measure           |
| `states` (new, lazy)  | `hover`, `press`, `press()`, the state tween                                                                                                                                                                                                                                                                                                                                                | ceiling 2.5 kB, the engine not counted                              |
| `drivers` (new, lazy) | `scroll` with both implementations                                                                                                                                                                                                                                                                                                                                                          | ceiling 4 kB, the engine not counted                                |

- **The seam** is the one the five lazy entries already use [Doc: `feature-loader.ts`]: `engine-entry.ts` calls
  `provideEngine(api)` when it evaluates; `engineModule()` gives the API or undefined; `loadEngine()` imports the
  entry. The API is what the core's facade needs and no more: `bindAttachment(record)` (which returns what `update`,
  `detach`, `play` and `setPresent` forward to), `claimsOf`, and `readAttributes(element)` for the scanner.
- **Everything stays public** (`CLAUDE.md`): the values of the engine's modules are exported from
  `@udixio/motion/engine` (`claimsOf`, `CLAIM_LEVELS`, `compareClaims`, `handBackAim`, `playPlan`, `holdKeyframe`,
  `setStateTween`, `stateTween`, `planTiming`, `reducedPlan`, `channelsOf`, `propertyOf`, `toWaapiKeyframes`,
  `SPATIAL_PROPERTIES`, `readAxisBase`, `parseAxisBase`, `NEUTRAL_AXIS_BASE`, `dispatchMotionStart`,
  `dispatchMotionEnd`, `presenceTrigger`), and **their types from the main entry**, which costs nothing. `index.ts`
  stops exporting those values. It keeps `readKeyframes`, `isMotionFrames`, `resolveWaapiTiming`, `waapiSupport`,
  `readReducedWord`. The bridge's values (`claimExternally`, `claimLegacy`, `LEVEL_OF_VERB`, `settleClaims`) are the
  engine's exports; `ClaimingVerb` and the other types come from the main entry (§5.1).
- **No module of the core imports a value from a module of the engine**, except through `engineModule()`. The
  `core` line is the test of it. Where a module serves both (`keyframes.ts`, `timing-plan.ts`, `reduced-form.ts`),
  tree-shaking keeps the core's part only as long as the core imports those few names; if the measure shows
  otherwise, the module is cut in two files, not the rule bent.
- `states` and `drivers` import the engine's modules; the build must leave those modules in `dist/engine.js`, or in
  chunks that only the three entries import, never in `dist/index.js`. `scope` reaches the claims through
  `engineModule()` for `inspect`, and lists none while the engine is not loaded.
- **What it costs: the first frame** (§3.7). An attachment made before the engine has landed binds when it lands,
  without an entry. The scanner and `attach` start the load at once, and a static
  `import '@udixio/motion/engine'` removes the wait. The lever that revision 2 kept for last (the scanner's reading
  as a lazy module) is this decision, made for the whole engine.
- **The lines of `.size-limit.json`**:
  - `core`: `limit` unchanged, `25 kB`; `ignore` gains `./engine.js`, `./states.js`, `./drivers.js`;
  - `engine`: `dist/engine.js`, `import: "*"`; its limit is its first green measure at the end of the step, rounded
    up to the next 0.1 kB plus 5 %, and **not above 13 kB** without the designer;
  - `states`: `dist/states.js`, `ignore: ["./engine.js"]`, `2.5 kB`; `drivers`: `dist/drivers.js`, the same
    `ignore`, `4 kB`; both set at their first green measure by the same rounding, never above those figures;
  - `core-new`, the projection: the main entry imported as `{ attach, defineMotion, defineTrigger, getBinding }`
    **together with** `dist/engine.js` whole (one line with both paths; how `size-limit` writes it is read in its
    documentation by the task that adds it). It is what the new model weighs without the old bindings, less the
    scanner. Its ceiling is its first measure plus 5 %. The 12 kB that revision 2 gave as the figure where step 4/8
    must act is withdrawn with the estimate it came from: the measure goes to the designer of step 4/8, who sets it.
- The two export blocks of `package.json`, `vite.config.mts` and `size-report.json` gain `engine`, `states` and
  `drivers`. The docs' "Loading and weight" page lists the three chunks; the home's core figure is the measure.
- The per-axis split is out of all this: it arrives at step 4/8 as a module of the engine loaded on first need (§4.2).

### 6.3 Where the ceiling is judged, and what happens above it

**Retired by §6.6**: no line is judged, and step 5/8's choice for the engine is made there.

- **Since the maintainer's answer of 2026-11-29 the `core` line is judged against 27 kB until the end of step 5/8**
  (§6.5), and against 25 kB from the removal task on. What follows is how it was judged until then.
- **The `core` line is judged against 25 kB now**, at the end of the task that makes the engine an entry (§6.4), and
  again at the end of the step. It no longer waits for step 5/8.
- **If the core is above 25 kB once the engine is out**: the task stops and the figures go to the designer, with the
  ten largest modules of `dist/index.js`. Nothing is raised by the planner or an implementer, and a figure above
  25 kB is the maintainer's to accept: it is his budget.
- **Step 5/8 decides where the engine lives for good.** After the removal of the old model, the designer of that
  step reads `core` and `core-new` and either keeps the entry lazy or lets the adapters import it with their own
  code (their users always need it). Nothing of step 3/8 depends on the choice: the seam is one loader.
- If `engine` is above 13 kB at the end of step 3/8, step 4/8 starts by measuring it per module before it adds
  `change`, `inView`, the target options and `timingBy`.

For the other entries the slice touches (`layout` for §3.9, `scope` for `inspect`, `presets` for two definitions,
`continuous` for the bridge calls): a ceiling moves only with the measure in the report, and by at most 0.5 kB. The
old `continuous` entry is not given the new scroll driver: it keeps its ceiling and disappears at the end of step 5/8.

### 6.4 Where the tasks put their code

One task is added before Task 11/35, and the tasks after it follow this table. "Engine" means a module imported by
`engine-entry.ts` and by no module of the core.

| Task           | Placement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10b/35 (new)   | `engine-entry.ts` (exports of §6.2, `provideEngine`); `loadEngine` / `engineModule` / `provideEngine` in `feature-loader.ts`; `index.ts` keeps the types and drops the engine's values, and exports the bridge; `vite.config.mts`, both export blocks of `package.json`, `scripts/package-exports.test.mjs`, the `engine` and `core` lines of `.size-limit.json`, `size-report.json`. The specs of Tasks 3/35 to 10/35 import their modules directly and do not change. **Controller**: build and measure; `core` must be back near its figure before the step plus `define-motion.ts`'s growth, and under 25 kB. |
| 11/35          | `trigger.ts` in the core: the contracts' types, `defineTrigger`, the map of definitions, the reserved names. The built-in triggers register with the engine (`registerBuiltInTrigger` is the engine's). `presence-state.ts` in the core, as planned.                                                                                                                                                                                                                                                                                                                                                              |
| 12/35          | `attach.ts` in the core is the facade only: `attach`, `Attachment`, `getBinding`, the record of what was asked (description, `present`, a waiting play), the call to `loadEngine`. `attachment.ts` in the engine: `bindAttachment`, the bindings, the comparison of `update`, `detach` through `forget`, the defined triggers' runtime. A test `an attachment made before the engine lands binds then, without an entry` (the loader made to resolve late), and one with the entry imported first.                                                                                                                |
| 13/35          | Engine (`attachment.ts`): the manual play, the reduced forms, a name defined later, boxless. The facade's `play` before the engine lands returns a deferred handle (`deferredHandle`).                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 14/35          | `triggers/presence.ts` in the engine, registered by `engine-entry.ts`; `presenceTrigger` exported from the engine entry. An absent element before the engine lands: `inert` and the phase at once, the keyframe at the landing.                                                                                                                                                                                                                                                                                                                                                                                   |
| 15/35 to 18/35 | `states` and `drivers` as planned; they import the engine's modules, their loaders resolve after `loadEngine`, their size lines ignore `./engine.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 19/35          | Tests only; they import `@udixio/motion/engine` first, so that no case depends on the load.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 20/35, 21/35   | The bridge and the phase mark are in the core, as planned; the registry's side of §5 is in the engine.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 22/35          | The scanner, in the core, only detects a `data-motion-<trigger>` attribute, starts `loadEngine` and hands the element over; `html-attributes.ts`, in the `attributes` entry (§6.5), reads the table of §3.10. Case F1 runs with the engine landed (the scan before the insertion started it); a new case: an insertion before it lands is attached without an entry. Superseded in its detail by §3.10 and the 22/35 row of §4.4.                                                                                                                                                                                 |
| 23/35          | `inspect` and `revert` reach the claims through `engineModule()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 24/35, 25/35   | React calls the facade; nothing of the engine is imported by the adapter at this step. The browser fixture imports the entry where a case reads a first frame on the first client render.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 28/35          | The lines of §6.2, measured; `core-new` added; no `core` raise.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 31/35          | "Loading and weight": the three new chunks; the sentence on the static import (§3.7); the sentence that explained a core above 25 kB is not written.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### 6.5 After Task 12/35: the measure corrected, and what leaves the core

**Its caps, its sum and its levers are retired by §6.6**, which also says what comes back to the core. What it says of
how a lazy line is measured, and of how an entry reaches the engine, stands.

**Amended 2026-12-07 (the plan of step 5c, decision D2; the maintainer delegated the choice):** a lazy line is no longer a sum of files gzipped one by one. Since the build writes one file per module (the step 5/8 spec, §3.1.1 D), that sum grew with the number of files and not with the code: `engine` went from 59.9 to 81.5 kB while the bundled code of the same modules went down. Each line is a bundle: `engine` as `core` is, and `states`, `drivers`, `axis-split`, `continuous` and `scope` as their entry bundled with the files the core loads left out, which is what a bundled page adds. The requests and the bytes of a page with no bundler are given apart. What (b) says below of a sum of files is superseded; what it says of what a line measures stands.

Reported after `f0d1fbc9`: `core` 24.85 kB, `engine` 18.72 kB, `core-new` 33.41 kB. Read on the build of 2026-11-28
23:08 [Test: the import closure of each entry in `dist/`, each file gzipped]:

| What                                                                    | Figure                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dist/engine.js`, the only file the engine loads that the core does not | **9.70 kB**                                                                                                                                                                                                            |
| Files `dist/engine.js` imports that `dist/index.js` imports too         | about 9 kB: `define-motion` 4.25, `manifest` 3.07, `motion-style` 2.26, `runtime` 2.19, `spring-data` 1.73, `timing-plan` 1.33, `claim-bridge` 1.26, `slots` 1.20, `runtime-policy` 0.93, `box` 0.73, three small ones |
| `attachment.ts` alone (minified, gzipped)                               | 2.80 kB for 715 lines; `claims.ts` 5.23 kB for 1840 lines                                                                                                                                                              |

**(a) Neither the estimate nor the code is the problem: the line is.** The `engine` line bundles `dist/engine.js` with
everything it imports, so it counts nine kilobytes that a page already has with the core. The 6.8 kB that
`attachment.ts` "added" are 2.8 kB of its own and the core's chunks it is the first to import (`runtime`,
`motion-style`, `box`, `define-motion`). The engine's own weight is 9.70 kB, under the estimate of §6.2. No rewrite of
`attachment.ts` is asked for. If the engine passes its cap later, `claims.ts` is read first (it is more than half of
it), then `attachment.ts` (the review's list: the options view, the comparison helpers, the waiting).

**(b) The structure stays: one engine, no chunk per trigger.** What changes is what the three lazy lines measure
[Design]:

- **A lazy line of the new model measures what its entry adds to a page that has the core**: the files of the
  entry's import closure in `dist/` that are not in the closure of `dist/index.js`, **each gzipped, summed**. For
  `states`, `drivers` and `attributes`, the closure of `dist/engine.js` is left out too.
- How (corrected after Task 12b/35): the figure is a sum of files, not a bundle. An `esbuild` bundle of the entry
  with the core's files left out does not reproduce it, so `.size-limit.mjs` computes the added files from `dist/`
  when the check runs and gives them to the line. It is what a browser downloads after the core, which is the
  question the line answers.
- The older lazy lines (`layout`, `value`, `sequence`, `gesture`, `text`, `continuous`) keep their measure and their
  ceilings: they are not touched at this step. The "Loading and weight" page says, for the new chunks, that the
  figure is what they add.
- **After Task 13/35 the engine measures 12.38 kB** [Test], and the presence trigger and the HTML reading are still
  to come: 13 kB does not hold. Two decisions, before Task 14/35 [Design]:
  - **The HTML reading is an entry of its own, `attributes`** (`@udixio/motion/attributes`, `dist/attributes.js`):
    `html-attributes.ts` and its entry file. Only the scanner needs it; a page written in React, Angular or Svelte
    never loads it. The scanner starts `loadEngine` and `loadAttributes` together, as soon as a scan meets a
    built-in trigger's attribute (§3.10), and reads the element when both have landed
    (`feature-loader.ts` gains `loadAttributes` / `attributesModule` / `provideAttributes`; `EngineApi` loses
    `readAttributes`). A page that must not wait imports both entries (§3.7). Cap: 1.5 kB of what it adds, then 1.3 kB since the
    measure of Task 20/35 (below).
  - **The presence trigger stays in the engine, and the engine's cap for the end of step 3/8 is 14 kB.** Presence is
    the trigger whose first frame matters, and a chunk of its own would put a second load between an insertion and
    its entry for about one kilobyte. 13 kB was this spec's own guard, set on an estimate; it is not a figure the
    maintainer gave. Expected with presence: near 13.5 kB [Hyp].
  - **Above 14 kB the task stops** and the figures per module go to the designer. Nothing else is added to the
    engine at this step.
  - **After Task 14/35's fix round the engine measures 14.05 kB** [Test], and nothing in it is superfluous: the
    lever named for it (the options view as a plain copy) saves 30 bytes and breaks "a function option is read when
    it is used" (§3.3), so it is withdrawn. **The cap for the end of step 3/8 is 14.5 kB**, and it is the last
    figure of this step: Tasks 20/35 and 27/35 still add to `claims.ts` (the legacy end, the hold applied while
    flying), and a cap moved by 50 bytes at each of them would measure nothing. The line's limit follows the measure
    (14.1 kB now). Above 14.5 kB the task stops and the figures per module go to the designer.
  - **After Task 15b/35 the engine measures 14.91 kB** [Test]: 0.86 kB more, and all of it is code that §3.2 moved
    into the engine from the two entries that were going to hold it (the level by name and the reduced path of every
    state and driver), plus the call of an installed tween. The weight followed the code, so **the caps follow it
    too, and their sum does not move**: it was 22.5 kB (14.5, 2.5, 4 and 1.5) and stays 22.5 kB.

    | Line         | Cap at the end of step 3/8 | Why                                                        |
    | ------------ | -------------------------- | ---------------------------------------------------------- |
    | `engine`     | **15.5 kB**                | 14.91 now; Tasks 20/35 and 27/35 still add to `claims.ts`  |
    | `states`     | 2.0 kB (was 2.5)           | no state tween ships, and the reduced path is the engine's |
    | `drivers`    | 3.5 kB (was 4)             | the reduced path and the range passing are the engine's    |
    | `attributes` | 1.5 kB                     | unchanged                                                  |

    The sum is the guard from now on: a cap moves only if another one gives the same bytes back, and a sum above
    22.5 kB stops the task and goes to the designer. Each line's limit in the configuration follows its measure.

  - **After the group-4 fix round** the engine measures 15 529 B (the phase observer of §3.5 and a leak guard, both
    required). By the rule above, 0.05 kB moves: `engine` 15.55 kB, `states` 1.95 kB (it measures 826 B); the sum
    stays 22.5 kB.
  - **Before Task 20/35** the engine has 21 bytes left, and the legacy end of §5.2 (the kept frame of X5, the check
    of the top hold) and Task 27/35 are still to come in `claims.ts`. By the same rule 0.7 kB moves: `engine`
    **16.25 kB**; `drivers` 3.0 kB (it measures 2.62 kB and is finished); `attributes` 1.3 kB (not built yet; if it
    cannot fit, that is a question for the designer, not a reason to move the engine back). The sum stays 22.5 kB.
  - **After Task 20/35 the core measures 25.50 kB, above its 25 kB** [Test]. Read in the core's bundle: the bridge's
    chunk is 2.1 kB minified, and `bind.ts` and `slots.ts` grew by the legacy claims; the manifest, the lever named in
    (c), keeps 4.2 kB minified of which the old model needs most (its defaults per verb), so its gain is small and
    it is not the one applied. **The lever applied: the legacy side of the bridge leaves the core** (§5.1). The core
    keeps the call `engineModule()?.claimLegacy(…)`; `claim-bridge.ts`, the levels and the legacy end are the
    engine's. Expected: `core` near 24.8 kB, `continuous` back near 8.05 kB [Hyp]; the controller measures before the
    task is committed, and a core still above 25 kB comes back with the ten largest modules of its bundle.
  - **Those bytes are counted where they go**: the sum of the four caps was a guard for what the new model adds, and
    this is code that leaves the core. The engine's cap is **16.95 kB** (16.25 plus the 0.7 kB that move) and the sum
    23.2 kB; the rule of the sum applies from that figure.
  - **After Task 20/35 as moved**: `core` 24 995 B, `continuous` 8 199 B [Test]. `continuous` at **8.2 kB** is
    confirmed: it is inside the 0.5 kB that §6.3 allows that line, which goes at the end of step 5/8. **The core has
    5 bytes left and three tasks still write in it** (21/35, 22/35, 26/35), so room is made before they start, in
    this order, each measured:
    1. `inserted.ts` is not in the main entry: it is an entry of its own, `@udixio/motion/inserted`, which only the
       Svelte adapter imports (§3.7). The core never pays for it.
    2. The legacy presence does not start writing `data-motion-phase` at this step if it does not already
       (§3.6): `presencePhaseOf` reads both marks, and an author's CSS moves to the new mark at step 5/8.
    3. The fix round of Task 20/35 removes the kept-frame record and the bridge's map (§5.1, §5.2): the engine
       shrinks, and whatever the core held for them goes.
    4. The manifest's lists (§6.5 c), applied if its measure gives 0.3 kB or more.
       Task 22/35's detection must then fit in what is free. If it does not, the task stops with the bundle's ten
       largest modules, and a core above 25 kB is the maintainer's to accept (§6.3).
  - **`inserted`** measures 418 B whole [Test: `218b4862`]; the 0.4 kB this spec gave it was an estimate. Its line
    keeps the measure of the older lines (the file whole) and its cap is **0.45 kB** (the measure plus 5 %). It is
    not one of the four lines of the sum: it is a helper of the Svelte adapter and no page of the new model loads it
    for the engine's sake.
  - **The core is at 25 002 B: two bytes above its 25 kB**, since the main entry exports `attachmentsOf` again
    (§3.3), and **no lever is left**. The manifest's lists were tried in the fix round of Task 20/35 (`abf092f1`)
    and gave 0 B (24 998 B before and after): the core reads `motionManifest` whole, so a smaller module beside it
    removes nothing; the experiment was undone. Task 22/35 still adds the scanner's detection.
  - **The core's figure is the maintainer's, and he has given it**: the maintainer answered "continue" to the message that gave the three recommendations (2026-11-29; recorded verbatim in the plan, Task 1/35 Step 2). It is taken as his approval of the three, and he can still overturn any of them at gate 2/3. **The `core` line is 27 kB while both
    models coexist, and goes back to 25 kB in the removal task that ends step 5/8.** It is a ceiling, not a target:
    each task that writes in the core still records its bytes in the ledger, the core stays what a page needs
    before anything moves (§6.2), and above 27 kB a task stops and the figure goes back to him.
  - **After Task 22/35**: `attributes` measures 1 416 B [Test], and nothing in it can go without a behaviour of
    §3.10. By the rule of the sum, 0.15 kB moves from the engine, which has more than that unused: `attributes`
    **1.45 kB**, `engine` **16.80 kB**; the sum stays 23.2 kB. `core` is at 25 778 B on its 27 kB line.
  - **An entry reaches the engine through `engineModule()`, never by importing one of its modules** [Design]. A
    static import of `attachment.js` from `driver-entry.ts` makes the build cut that module out of `dist/engine.js`
    into a chunk of its own, and the engine's line pays 0.72 kB for the same code in two files [Test: Task 18/35].
    So `state-entry.ts`, `driver-entry.ts` and `attributes-entry.ts` import **types only** from the engine's modules;
    `EngineApi` gains `registerBuiltInTrigger`, and an entry registers when it evaluates: at once when
    `engineModule()` is defined, else when `loadEngine()` resolves. No new function is added to the core for it.
    This replaces §6.2's "`states` and `drivers` import the engine's modules". The check: `dist/engine.js` is the
    only file of the engine's line after each of the three entries is built.
  - **`core-new` is a projection, not a budget**: its limit follows its measure (24.86 kB now, so 26.2 kB with the
    5 % of §6.2) each time a ruling of this spec moves it, with the figure in the ledger. What it says is kept for
    step 5/8: the new model alone, with its engine, already weighs what the core may weigh, so the engine is not
    going back into the core there.
  - **Handed to step 4/8**: the engine is then full. What that step adds (`change`, `inView`, `focus`, the target
    options, `timingBy`, the split) goes in entries by contract, as `states` and `drivers` do, and its designer
    decides, with the `core-new` measure, whether presence joins an `events` entry there.
- **`core-new` was written the wrong way round**: it imports the main entry whole (the old model with it) and the
  engine by names. It is the main entry imported as `{ attach, defineMotion, getBinding }` and `dist/engine.js`
  imported whole, the other lazy entries left out. Its ceiling is its first measure plus 5 %.

**(c) The core has 0.15 kB left, and about 1 kB is still to come** (the facade's waiting play, the scanner's
detection, the legacy claims and the phase mark in `bind.ts`, `inserted.ts`) [Hyp]. Two things leave it now, both
because only the engine uses them [Design]:

- **`defineTrigger`, the map of trigger definitions and the check of the reserved names** (`trigger.ts`, 0.90 kB
  alone) are the engine's, exported from `@udixio/motion/engine`; the three contracts' **types** stay in the main
  entry. A page that defines a trigger needs the engine to play it, so it imports the entry it must have anyway, and
  that static import also binds its first attachments in the calling task (§3.7). The scanner does not hold the
  map: it learns the defined names from the engine, through `onTriggerDefined` (§3.10).
- **`readMotion`, `MotionReading`'s builder and `UnreadMotion`** move from `define-motion.ts` to a module of the
  engine, `read-motion.ts`, exported from the engine entry (types from the main one). `defineMotion`, its two
  validations and `resolveMotion` stay.
- Expected: `core` near 23.5 kB after the two moves, near 24.5 kB at the end of the step [Hyp]. `presence-state.ts`,
  `claim-bridge.ts` and the facade of `attach` stay: the old bindings use the first two, and the third is the seam.
- **The next lever, named now and applied only if the core passes 25 kB again**: `manifest.js` is 3.07 kB of the
  core's closure, because `define-motion.ts` imports the whole manifest for a name pattern, the reserved lists and
  the keys of a spec [Doc: the imports of `define-motion.ts` and `trigger.ts`; Hyp for how much of it the bundle
  keeps]. Those few lists go in a small module that both the core and `manifest.ts` import. It changes no behaviour
  and no export. Its gain is measured before it is promised.
- Above 25 kB after that lever: the figure is the maintainer's to accept (§6.3).

**(d) The lines and the tasks.**

| Line         | Measure                                                                              | Limit                                                             |
| ------------ | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `core`       | `dist/index.js` whole, the lazy entries left out (as now)                            | 25 kB                                                             |
| `engine`     | what it adds to the core                                                             | 15.0 kB after Task 15b/35; at most 15.5 kB at the end of the step |
| `states`     | what it adds to the core and the engine                                              | first measure plus 5 %, at most 2.0 kB                            |
| `drivers`    | what it adds to the core and the engine                                              | first measure plus 5 %, at most 3.5 kB                            |
| `attributes` | what it adds to the core and the engine                                              | first measure plus 5 %, at most 1.45 kB                           |
| `core-new`   | the main entry as `{ attach, defineMotion, getBinding }` with `dist/engine.js` whole | first measure plus 5 %; reported to the designer of step 4/8      |

| Task              | Placement, in addition to §6.4                                                                                                                                                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 12b/35 (new, now) | `trigger.ts`'s values and `readMotion` (`read-motion.ts`) become the engine's, with their exports moved from `index.ts` to `engine-entry.ts` (types kept in `index.ts`); the three lazy lines measure what they add; `core-new` corrected; `size-report.json` and its test follow. **Controller**: build and measure; `core` near 23.5 kB, `engine` near 11 kB. |
| 13/35             | Engine only, except the facade's waiting play (a deferred handle, a few lines). The registry's `onSettle` (§3.6) is in `claims.ts`.                                                                                                                                                                                                                             |
| 14/35             | `triggers/presence.ts` in the engine. In the core, only what an absent element needs before the engine lands: one call to `presence-state.ts`. The engine must stay at or under 14 kB with it: the controller measures before the task is closed.                                                                                                               |
| 15/35 to 18/35    | `states` and `drivers`: nothing in the core but their two loaders. A built-in trigger registers with the engine's map when its entry evaluates.                                                                                                                                                                                                                 |
| 22/35             | `html-attributes.ts` and `attributes-entry.ts` are the `attributes` entry (`vite.config.mts`, both export blocks of `package.json`, its line); in the core, the scanner only detects, starts the two loads and hands the element to `attach` with what `attributesModule().readAttributes(element)` returns. Nothing of the reading is in the engine.           |
| 19/35             | Tests only.                                                                                                                                                                                                                                                                                                                                                     |
| After each        | The controller records `core`, `engine` and `core-new` in the ledger. A `core` above 24.8 kB before Task 20/35 applies the manifest lever first.                                                                                                                                                                                                                |

### 6.6 The weight is an alert: the policy, and what the budget had taken

**The maintainer's decision (2026-11-29).** The weight of a bundle is an alert, never an architectural constraint. No
behaviour is degraded and no code is put in a worse place to fit a number without his explicit agreement. A lazy entry
stays only where it is a gain for the user: an optional feature that loads when it is used. What the core's budget
took from the behaviour comes back. This section wins over §6.2 to §6.5, over the rows of §4.4 and §6.4 that cite
them, and over the plan.

**(a) The policy** [Design].

- **`size-limit` measures and fails nothing.** `.size-limit.mjs` keeps every line, which says what an entry is and
  how it is measured, and loses every `limit`: a line without one is printed and passes [Doc: `size-limit` 11.2,
  `create-reporter.js`, the `unlimited` case]. The `size` script of `packages/motion` and the `size` target of the
  pull-request workflow stay; they fail for a broken export map or a stale report, never for a figure.
- **The last measure is `size-report.json`, committed, and it is the alert.** Its test fails when the committed
  figures differ from the build by more than gzip noise, so no change of weight is committed unseen: it is a line of
  a diff. The repair is `node scripts/size-report.mjs`, never a change of code.
- **What a change of weight asks for is an explanation.** The commit that regenerates the report names, in its
  message, the entries that moved and what moved them. At each hand-back to the maintainer the controller gives the
  entries that moved since the last one: before, after, cause, one line each.
- **What nobody does for a figure**: change a design, move code to another entry, shorten a message or a report, drop
  or postpone a behaviour, stop a task. Not the implementer, the controller, the reviewer or the designer. A growth
  that reveals a defect in its own right (one module built into two chunks, a dependency pulled whole for one name,
  dead code) is reported as a finding with its measure and fixed for that reason.
- **Retired**: the `core` line's 25 and 27 kB, and its return to 25 kB at the end of step 5/8; the caps of
  `engine`, `states`, `drivers`, `attributes`, `inserted` and their sum; "a ceiling moves by at most 0.5 kB" for
  `layout`, `scope`, `presets` and `continuous`; every "the task stops and the figures go to the designer"; the
  manifest lever; the limit of `core-new`. `core-new` stays as a measure: what the new model weighs without the
  old one.
- The test `motion CSS size budget accepts the artifact and rejects an oversized one` asserted a limit. It becomes
  `the motion-css line measures each fragment the stylesheet imports`: the line's figure (`size-limit --json`) grows
  when a fragment does.
- The docs: the "Loading and weight" page loses "The package's size check enforces a budget for each import path"
  and the paragraph on the 27 kB line; the comments of `size-report.mjs`, `.size-limit.mjs` and `motion-facts.ts`
  say "measures", not "budgets" or "ceilings".

**(b) The lazy entries, one by one** [Design].

| Entry                                                          | Stays lazy? | Why                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout`, `value`, `sequence`, `gesture`, `text`, `continuous` | Yes         | Each is a feature a page may never use, loaded when it is.                                                                                                                                                                                                                                             |
| `states`, `drivers`                                            | Yes         | `hover` and `press`, and `scroll`: triggers a page may never use. A state has no first frame, and a driver's is measured (§7.5).                                                                                                                                                                       |
| `attributes`                                                   | Yes         | The HTML writing only: a page written with an adapter never loads it. It loads beside the engine, not after it, so it adds no wait.                                                                                                                                                                    |
| `inserted`                                                     | Not lazy    | A module the Svelte adapter imports with its own code. Unchanged.                                                                                                                                                                                                                                      |
| `engine`                                                       | Until 5/8   | Optional only while the old model exists: the library's components and its Angular and Svelte adapters are still on the old one, so a page of today would download it for nothing. From the removal task that ends step 5/8 it is what every page needs, and it is loaded with the main entry (below). |

- **The engine at the end of step 5/8** (this replaces §6.3's "step 5/8 decides"): the main entry imports the
  engine's modules statically. `loadEngine`, the pending attachments of `attach`, the deferred handle of a play,
  `whenEngine` and "binds when the engine lands, without an entry" (§3.7) are removed with the old model, and
  `defineTrigger` and `readMotion` are exported from the main entry again. Whether `@udixio/motion/engine` stays as
  a second path to the same values is that step's designer's to say.
- **What is kept until then, and is the maintainer's to overturn**: an attachment made before the engine has landed
  binds without an entry (§3.7). It is the wait every entry loaded on use has, its remedy is one static import, and
  ending it now means the main entry imports the engine at this step: about 16.3 kB more for every page of the old
  model [Test: `size-report.json`, `engine`]. It is the only behaviour this section leaves behind a load.

**(c) What comes back now** (Task 28b/35) [Design].

| What the budget took                                                                                        | Now                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A legacy play that started before the engine was never claimed: for a loop or a scrub, the life of the page | The claims are kept in the core and the registry takes them when the engine lands, before anything of the new model binds (§5.1). Case X7.           |
| `inspect` listed no attachment before the engine had landed                                                 | It lists every attachment, with `bound` (§3.3). Case O2.                                                                                             |
| The legacy presence did not write `data-motion-phase`                                                       | It writes both marks (§3.6). Case P7. If a suite of case X6 fails on the new attribute, the task stops with the assertion: X6 is not edited to pass. |

**(d) Decided beside a figure, and kept for a reason of design** [Design]. None of these degrades a behaviour.

- An entry reaches the engine through `engineModule()` and imports types only (§6.5): one module is in one file.
- The presence trigger is in the engine, not in a chunk of its own: no second load before an entry.
- The binder that remembers a state watches the mark itself (§3.5): the core's `writePhase` stays a plain write.
- The layout reaches the registry by `engineModule()?.settleClaims(…)` (§3.9): the registry is built into one entry.
- `inserted` is an entry of the Svelte adapter, and `attributes` one of the scanner.
- `defineTrigger` and `readMotion` are exports of the engine entry while the engine is one (b).
- A legacy end records no kept frame (§5.2): the element's `style` is the one source of truth.

**(e) Later, and not at this step.** The steps before this one were written under the same budget (for one,
`045b79d9`, "the deferred presence keeps its state in fewer values, to fit the core budget"). Step 4/8 starts with a
reading task: the commits of `packages/motion` whose message or diff cites the budget, each with what it changed and
whether a behaviour or a clearer structure was given up. The list goes to the maintainer; nothing is undone without
him.

**(f) What the step's report says about weight** (§7.4).

- One table: every entry of `size-report.json` and the three adapters, at the start of the step (the commit before its
  first; an entry the step created has no figure there) and at its end, the difference, and what made it, in a few words.
- What a page downloads, as sums of that table: a page of the old model; an HTML page of the new model with
  `presence` alone, then with the four triggers; a React page of the new model with the four triggers.
- **Beside other libraries**, for the same four uses (an entry and an exit, a hover and a press, a scroll-linked
  motion, a layout move): Motion (`motion`, its `animate` and its React components) and anime.js are dependencies
  of the workspace, so each use is bundled and gzipped with the tool of the report, and the figure is [Test]. A
  library that is not installed is quoted from its own documentation, with the page and the date, [Doc]; none is
  installed for the comparison. The table says what each figure includes, since no two libraries cut a feature the
  same way.
- The list of (c), and the behaviour of (b) that is kept.
- No figure is called a pass or a failure.

---

## 7. Acceptance

The fixture of most browser tests: an `article` of 200 by 120 px with `lift` (`{ keyframes: { scale: 1.04 } }`) on
`hover` and `dip` (`{ scale: 0.96 }`) on `press`, attached once with `attach()` and once through `connectMotion()`.
Pointer and keyboard events are real ones (the browser provider's `userEvent`), not dispatched by hand. A value is
read with `getComputedStyle` at each animation frame. Browser files run one at a time, in the three engines.

**"No jump" is one helper, calibrated before any test uses it** (review 12, I6). The candidate criterion: between two
consecutive frames the value moves by no more than 1.5 times its largest move of the two frames before, or 0.004 of a
scale (1 px), whichever is larger. It is not trusted as written: a fast spring leaves rest and accelerates, and its
second frame may exceed that bound with no jump at all [Hyp].

- **The calibration**, a task of its own before the first browser test of the registry (§10, 4/12): the helper,
  `expectNoJump(samples)`, in one test utility with its constants, is run on **healthy** transitions: a hover from
  rest and a return to rest, with `spring.fast.spatial` and `spring.default.spatial`, at a scale of 1 and of 4, in the
  three engines, on plain WAAPI animations (no registry). It must report no jump on all of them, and must report one on
  a transition into which a jump of 0.02 of a scale (5 px) is injected by script.
- If the candidate fails either way, the helper becomes a comparison with a reference: the same transition played
  alone on a twin element started in the same task, the two read frame by frame, within 1 px or 0.004 of a scale (as
  case C1's reference run already does). The tests call the helper and do not know which of the two it is.
- The calibration's figures go in the step's report.

**"At about 40 %" never depends on real time.** A test that interrupts a transition part-way runs with the scale at 4
and triggers the interruption when the value read crosses the 40 % mark, or pauses the transition and sets its
`currentTime`, as the spike does.

### 7.1 Unit (node)

| #   | Subject                                       | Assertions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| U1  | `readKeyframes`, `channelsOf`                 | One keyframe and a list; `x` and `y` are two channels, `scale` is `scaleX` and `scaleY`, `translate` written whole is `x` and `y`, `backgroundColor` is `background-color`, a custom property keeps its name; an empty list throws.                                                                                                                                                                                                                                                                                                                         |
| U2  | `toWaapiKeyframes`, `readAxisBase`            | With a base of `0px 0px` and `1 1`: `{ y: 24 }` gives `translate: 0px 24px`; `{ x: '100%' }` gives `100% 0px`; `{ scaleX: 2 }` gives `scale: 2 1`; `rotate: 90` gives `90deg`. With a base of `-50% 12px`: `{ y: -2 }` gives `translate: -50% -2px` in every keyframe. The parse of a computed `none`, of one, two and three values, of a percentage. Only the channels asked for are written. A legacy numeric keyframe on a neutral base gives what `frameToKeyframe` gives for the same input, field by field (minus `draw` and `along`).                |
| U3  | The timing plan                               | Event, state and exit defaults per property; `SPATIAL_PROPERTIES` decides; a `timing` applies to all; the scale multiplies the duration and the `delay`, at 0.5, 2 and 10; a negative scale is 0, a non-numeric one is 1.                                                                                                                                                                                                                                                                                                                                   |
| U4  | The reduced form                              | The table of §3.8, for each trigger and each form, including `fade` under a state and under a driver, a motion with no opacity, and the old words `instant` and `static`.                                                                                                                                                                                                                                                                                                                                                                                   |
| U5  | The order of claims                           | Pure functions: the top of a channel for every pair of levels; the same level; a covered claim; what the hand-back aims at (a covered state, a kept frame, something that runs, rest).                                                                                                                                                                                                                                                                                                                                                                      |
| U6  | `defineMotion`                                | A spec without a verb is accepted and frozen; an invalid one throws in development; a spec with a verb is validated as today; each reserved motion name throws in `defineMotion`, and none of them does in `defineShared` or `defineSequence`; `press` still defines; an inline spec is not in the canonical cache.                                                                                                                                                                                                                                         |
| U7  | A spec that carries old options               | Under a new entry, `rise` gives no stagger and `parallax` no range; `motion()` given a spec without a verb throws with the message of §3.1; `motionWhenDefined()` and `motionsWhenDefined()` given one (a name defined before the call, a name defined after it, a reference, an inline spec) bind nothing, report once, order the list and play what waited; `readMotion` gives an `UnreadMotion` for a layout motion and for a motion with a keyframe of only `draw` or `along`, and a reading without those fields when every keyframe keeps a property. |
| U8  | `defineTrigger`                               | Kebab-case; taken; each reserved word and prefix of the model's §3.2 and `axis-`; the registry is shared through `globalThis`.                                                                                                                                                                                                                                                                                                                                                                                                                              |
| U9  | The HTML reading                              | The attribute table of §3.10 to an `Attached` object: booleans, an exit alone, a range pair, an unknown option of a built-in trigger reported; `data-motion-presence="present"` is the mark, not a trigger.                                                                                                                                                                                                                                                                                                                                                 |
| U10 | The existing unit suites of `packages/motion` | Green, unmodified, until the task of §5.3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

### 7.2 Browser, in the three engines

| #                   | Case                                                                                                                                                                                                                                | Assertions                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Arbitration**     |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| A1                  | Hover, then press, then release, then leave                                                                                                                                                                                         | The scale settles at 1.04 with nothing inline: the hold is one finished registry animation on `scale` (`replaceState` `persisted`) and no `CSSTransition` is listed; pointer down: it goes to 0.96 with no jump in the first frames; pointer up, still over: it returns to 1.04 with no jump; leave: it returns to rest, and at the end the inline `scale` is empty and `getAnimations()` is empty. With a class that sets `scale: 1.1` at rest, the last value read is 1.1. |
| A2                  | Press first, then hover (Space held on the focused card, then the pointer enters)                                                                                                                                                   | The scale stays at 0.96 for ten frames: the hover is covered and creates no animation (`getAnimations().length` does not change). Key up: it goes to 1.04 with no jump.                                                                                                                                                                                                                                                                                                      |
| A3                  | Hover and press through `connectMotion()` and through React's `<Motion as={Card} hover press>`                                                                                                                                      | The same values as A1 at the four holds.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| A4                  | Events                                                                                                                                                                                                                              | The list of (type, `detail.trigger`, `detail.phase`, `detail.outcome`) for A1 is exactly the expected one; a listener on the parent receives none; a transition that is replaced ends with `cancelled` before the next start.                                                                                                                                                                                                                                                |
| A5                  | A touch pointer                                                                                                                                                                                                                     | `hover` never becomes active; `press` does.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| A6                  | Press by keyboard                                                                                                                                                                                                                   | Enter and Space start it; key up and blur end it; a repeated keydown does not restart it.                                                                                                                                                                                                                                                                                                                                                                                    |
| A7                  | The axis a motion does not name (review 12, B1): an element centred with Tailwind's `left-1/2 -translate-x-1/2` and a hover on `{ y: -2 }`; the same with a rest of `scale: 1 0.5` and a hover on `{ scaleX: 1.1 }`                 | The horizontal position of the element (its bounding rect) is read at each frame of the hover, the hold and the return: it never moves by more than 0.5 px. `y` goes to -2 px and back. The computed `translate` while held is `-50% -2px`, with nothing inline. At the end nothing is inline and the centring is the stylesheet's.                                                                                                                                          |
| A8                  | A hold against a CSS transition (review 12, B2): the fixture with Tailwind's `transition` utility on the card, A1's sequence                                                                                                        | At the hold, the scale never leaves 1.04 for twenty frames and no `CSSTransition` of `scale` is listed; the return ends at rest with no jump. The case S 10/10 of the spike, on the registry.                                                                                                                                                                                                                                                                                |
| **Interruption**    |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| I1                  | Hover left at about 40 % of its way                                                                                                                                                                                                 | No jump at the interruption; the scale returns to rest; nothing inline at the end.                                                                                                                                                                                                                                                                                                                                                                                           |
| I2                  | Press released at about 40 %, hover still active                                                                                                                                                                                    | No jump; ends at 1.04.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| I3                  | Ten hovers and leaves within 300 ms                                                                                                                                                                                                 | Ends at rest; one animation at most at any read; the events are balanced (as many ends as starts).                                                                                                                                                                                                                                                                                                                                                                           |
| I4                  | A higher state starts during a lower one's transition, and finishes first (review 12, I1): pointer down while the hover is at about 40 % of its way; the press reaches its hold while the hover's transition would still be running | From the pointer down, one registry animation at most on `scale` (the hover's is gone at the next read) and the hover's `motion-end` is `cancelled`. No jump. Once the press holds, the scale stays at 0.96 for twenty frames: nothing passes over the hold. Pointer up: it goes to 1.04 with no jump.                                                                                                                                                                       |
| I5                  | An exit starts while a manual play runs on the same property                                                                                                                                                                        | The manual play ends `cancelled`; the exit's last keyframe is read for twenty frames after it ends.                                                                                                                                                                                                                                                                                                                                                                          |
| **Reduced motion**  |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| R1                  | Policy reduced, A1's sequence                                                                                                                                                                                                       | Each hold is read in the task of its event (no frame waited); `getAnimations()` never lists a running animation, only the finished holds, one per held property, and nothing at the end; every event has `reduced: true` and both are received before the triggering handler returns.                                                                                                                                                                                        |
| R2                  | Presence under the policy, `rise`                                                                                                                                                                                                   | On the entry only `opacity` changes over time, and `translate` is never other than rest; on the exit `translate` never changes; with `reduced: 'end'` nothing animates.                                                                                                                                                                                                                                                                                                      |
| R3                  | Scroll under the policy                                                                                                                                                                                                             | No animation; rest. Turning the policy back starts it at the value of the current scroll position; turning it on again removes it.                                                                                                                                                                                                                                                                                                                                           |
| R4                  | `--udx-motion: none`, and a scale of 0                                                                                                                                                                                              | As R1 and R2 with `fade` read as `end`.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| R5                  | The policy turns to reduced during an entry and during a hover transition                                                                                                                                                           | Both are at their end at the next read.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **The first frame** |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| F1                  | An `li data-motion-presence="rise"` appended to a scanned list                                                                                                                                                                      | After one microtask: opacity 0 and `translate` `0px 24px`. The entry, paused, reads its first keyframe at `currentTime` 0 and a value between its two keyframes at its midpoint (what the first painted frame reads depends on the wall clock, so it is not asserted). No frame ever reads opacity 1 before the entry has ended.                                                                                                                                             |
| F2                  | The same with a `delay` of 200 ms                                                                                                                                                                                                   | Every frame of the delay reads the first keyframe.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| F3                  | React: an item rendered after the first commit                                                                                                                                                                                      | In a layout effect of its parent, the same reads as F1.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| F4                  | Content present when the scanner connects; a hydrated React tree                                                                                                                                                                    | No animation, nothing inline, phase `rest`.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| F5                  | A name defined after the element is attached                                                                                                                                                                                        | No entry; a later `setPresent(false)` plays the exit.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| **Presence**        |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| P1                  | Enter releases                                                                                                                                                                                                                      | After the entry: no inline `opacity` nor `translate`, phase `rest`; an element with a class that sets `opacity: 0.6` reads 0.6: the stylesheet's rest is back.                                                                                                                                                                                                                                                                                                               |
| P2                  | `{ enter: 'rise', exit: 'fade' }`                                                                                                                                                                                                   | The exit changes `opacity` only; its last keyframe is still read after it has ended, from a hold, with nothing inline; once `hidden` has hidden the element, no animation is left.                                                                                                                                                                                                                                                                                           |
| P3                  | `presence: 'rise'`                                                                                                                                                                                                                  | The exit is the entry's keyframes reversed, on the effects spring.                                                                                                                                                                                                                                                                                                                                                                                                           |
| P4                  | `exit: 'none'`; `{ exit }` alone                                                                                                                                                                                                    | Leaves at once; no entry.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| P5                  | Focus                                                                                                                                                                                                                               | The three focus cases of `bind.browser.spec.ts` (focus moved to `restoreFocus` before `inert`; kept focusable without it, with the warning; `inert` once focus leaves), on the new presence.                                                                                                                                                                                                                                                                                 |
| P6                  | Shown again during its exit                                                                                                                                                                                                         | Enters from the current values, no jump; `inert` released.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| P7                  | The mark                                                                                                                                                                                                                            | `data-motion-phase` is `enter`, `rest`, `exit` at the three moments; the author's `data-motion-presence="rise"` is never rewritten; a legacy presence writes both marks at the same three moments (`entering` and `enter`, `present` and `rest`, `exiting` and `exit`) and removes both when it is destroyed (§3.6).                                                                                                                                                         |
| P8                  | A state during an exit                                                                                                                                                                                                              | A hover on a leaving element creates nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| **Scroll**          |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| S1                  | `parallax` over `cover`, forwards and backwards                                                                                                                                                                                     | `translate` follows the scroll position at five positions; with a scale of 0.5 the distances are the full ones.                                                                                                                                                                                                                                                                                                                                                              |
| S2                  | The JavaScript implementation (`ViewTimeline` and `ScrollTimeline` removed from the window before the module loads)                                                                                                                 | The same five positions, within 1 px, one frame after each scroll.                                                                                                                                                                                                                                                                                                                                                                                                           |
| S3                  | `container`; `track: 'container'` with its default, with `['0%', '50%']` and with `['scroll 10%', '400px']`; a view range pair; `axis: 'inline'`; from HTML, `data-motion-scroll-range="cover"` with `track="container"`            | Each read at the start, the middle and the end of its range, native and JavaScript within 1 px of each other. The HTML misuse plays over `scroll` and is reported once.                                                                                                                                                                                                                                                                                                      |
| S4                  | Hand-back to a driver: a hover on `y` over a scroll motion on `y`; the pointer leaves while the page is scrolled by script                                                                                                          | While hovered, `y` is the hover's; after the leave, no jump beyond the scroll's own move; at the end the value is the driver's and the only animation is the driver's.                                                                                                                                                                                                                                                                                                       |
| S5                  | The first frame of a scroll motion while its module loads                                                                                                                                                                           | The measure of §7.5, not a pass or fail.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| **Channels**        |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| C1                  | Two claims on the two axes of one property, until step 4/8: during the entry of `rise` (`y`), a hover on `{ x: 8 }` starts                                                                                                          | The hover is covered: `y` and `opacity` stay within 1 px and 0.02 of a reference entry with no hover, frame by frame, and `x` does not move. When the entry has ended, `x` goes to 8 with no jump and `y` stays at its rest, within 0.5 px, at every frame of that transition and of the hold (the hover's base is read at its arrival, not half-way through the entry); on leave, back to rest; nothing inline at the end.                                                  |
| C2                  | A hover on `scaleX` while a kept frame holds `scaleY` (a manual play of `{ scaleY: 0.5 }`)                                                                                                                                          | While hovered both are read: the kept axis is carried by the hover's keyframes (§3.1). After the leave `scaleY` is 0.5 and `scaleX` is 1.                                                                                                                                                                                                                                                                                                                                    |
| C3                  | A kept frame                                                                                                                                                                                                                        | After `play({ keyframes: { x: 100 } })` the computed `translate` is `100px 0px`, with nothing inline and one finished registry animation; a hover on `x` and its leave return to 100, not to rest; `detach()` cancels it and the element is at rest.                                                                                                                                                                                                                         |
| C4                  | An entry that ends away from rest                                                                                                                                                                                                   | The channel jumps at the release, and development reports it once with the model's message.                                                                                                                                                                                                                                                                                                                                                                                  |
| **Coexistence**     |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| X1                  | `data-motion="fade"` with `data-motion-hover="lift"`; React `name="fade" hover="lift"`                                                                                                                                              | Both play; the legacy binding is there (`getMotion`), the new one too (`getBinding`).                                                                                                                                                                                                                                                                                                                                                                                        |
| X2                  | A legacy emphasis on `scale` (`press`, the preset) played while the new hover holds 1.04                                                                                                                                            | The emphasis is seen; at its end the scale is 1.04 at the next read, with no frame at 1.                                                                                                                                                                                                                                                                                                                                                                                     |
| X3                  | A legacy entry (`slide`) with a new hover on `{ x: 8 }` that starts during it                                                                                                                                                       | The hover is covered until the entry ends (a legacy claim holds both axes), then goes to 8 with no jump.                                                                                                                                                                                                                                                                                                                                                                     |
| X4                  | `data-motion="fade"` and `data-motion-presence="rise"` on one element                                                                                                                                                               | One entry, `rise`'s (its animations created once, one per timing group); one development report, asserted where the checks are built in; the same in React with `name="fade" presence="rise"`.                                                                                                                                                                                                                                                                               |
| X5                  | The legacy end rule                                                                                                                                                                                                                 | A legacy entry that ends at `scale: 1.1` leaves it inline and the registry lists nothing for it; a new hover on `{ x: 8 }` then holds `scale` at 1.1 and returns to it. With `--udx-motion-scale: 0.5` and with a legacy `disappear` shown again, a later hover reads what is inline at that moment, never the motion's last keyframe.                                                                                                                                       |
| X7                  | The engine lands during a legacy play (cold: the engine's load is held, §5.1)                                                                                                                                                       | A legacy entry, paused, started before the engine: once the engine has landed its channels are claimed at level 9, a manual play on `opacity` made then is listed under it and is not the top, and nothing is claimed once the entry has ended. A legacy loop started before the engine is claimed at level 3 when it lands, and a manual play is the top above it. A play that ended, or a binding destroyed, before the engine leaves no claim.                            |
| X6                  | Every existing browser spec of `packages/motion`, and the React, Angular and Svelte motion suites                                                                                                                                   | Green, unmodified, until the task of §5.3, which changes only the assertions it lists.                                                                                                                                                                                                                                                                                                                                                                                       |
| **Layout**          |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| L1                  | A card with `reflow` (legacy) and a new hover on `{ y: -4 }`, hovered at rest; then a sibling is removed                                                                                                                            | The hover alone starts no flight (the layout handle stays null). The flight of the removal ends with `y` at -4, with no jump at its start or its end.                                                                                                                                                                                                                                                                                                                        |
| L2                  | The pointer enters during the flight                                                                                                                                                                                                | No jump; at the end of the flight the card is in its new place with `y` at -4.                                                                                                                                                                                                                                                                                                                                                                                               |
| L3                  | The pointer leaves during the flight; the flight starts during the hover's transition                                                                                                                                               | No jump; the card ends in its place at rest; the events of the hover are complete.                                                                                                                                                                                                                                                                                                                                                                                           |
| L4                  | The same three with a press on `scale`                                                                                                                                                                                              | The same assertions on the scale.                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Others**          |                                                                                                                                                                                                                                     |                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| O1                  | `detach()` at each moment (during an entry, a hold, a return, a hold above a driver)                                                                                                                                                | Nothing inline, no animation, no mark, no listener (a later pointer event changes nothing).                                                                                                                                                                                                                                                                                                                                                                                  |
| O2                  | `inspect()` and `revert()`                                                                                                                                                                                                          | `inspect` lists the triggers of an attached element and its claims per channel with their level and which is the top; before the engine has landed it lists the attachment with `bound: false`, the names it was given and no claim; `revert` detaches.                                                                                                                                                                                                                      |
| O3                  | A defined trigger of each contract                                                                                                                                                                                                  | A state defined on a `data-active` attribute, an event on a custom DOM event, a driver on a range input: each plays through `attach({ triggers })` and through `data-motion-<name>`.                                                                                                                                                                                                                                                                                         |
| O4                  | A scale of 4                                                                                                                                                                                                                        | An entry lasts four times its duration at 1, within a frame.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| O5                  | Svelte server content (a page whose server HTML is parsed, then hydrated)                                                                                                                                                           | The server-rendered element with the legacy attachment has no animation and is marked present; an element an `{#if}` shows after hydration plays its entry; the same component mounted on the client (no server HTML) plays its entry; `settled: false` on the server element replays it.                                                                                                                                                                                    |
| O6                  | `update` (review 12, I2)                                                                                                                                                                                                            | `update({ hover })` on an attachment that had `presence` and `hover` removes the presence (no exit plays, the mark and `inert` are removed) and leaves the hover's hold untouched: no animation is created. `update` with an equal inline spec creates nothing. `update` without `present` keeps the presence it had.                                                                                                                                                        |
| O7                  | Two attachments on one element                                                                                                                                                                                                      | The scanner attaches `data-motion-presence="rise"`; then `attach(el, { hover: 'lift' })`: both triggers work, and `detach()` of the second leaves the presence. A second `attach(el, { presence: 'fade' })` attaches nothing, with one development report; the first presence still plays its exit.                                                                                                                                                                          |
| O8                  | Function and element options in React (review 12, I3): `<Motion presence="rise" restoreFocus={() => opener.current}>` re-rendered ten times during its entry, and a `scroll` with `container` from a ref                            | The entry is created once: one animation per timing group (two for `rise`, its opacity and its `translate`), each from its start to its end with a `currentTime` that only grows, one `motion-start` and one `motion-end`. The exit moves focus to what the latest function returns. The scroll animation is the same object after the re-renders.                                                                                                                           |
| O9                  | A module that fails to load, and an attribute that is removed                                                                                                                                                                       | With the `states` import made to reject: the element stays at rest, nothing is written, development reports it once, and a later `attach` tries again. Removing `data-motion-hover` from a hovered element hands the scale back to rest with its return, and removing the last attribute detaches.                                                                                                                                                                           |

### 7.3 Types

In the form the package already uses (`@ts-expect-error` lines in a spec file checked by `tsc`, as
`manifest-types.spec.ts` [Doc]).

| #   | Compiles                                                                                                                                                                                                                                                                   | Does not compile                                                                                                                                                                                                                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T1  | `defineMotion('lift', { keyframes: { scale: 1.04 } })`; a keyframe with `x: '100%'`, `backgroundColor`, `'--x'`; a spec with a verb, as today                                                                                                                              | A spec without `keyframes`; a verbless spec with `stagger`; `reduced: 'instant'` on a verbless spec                                                                                                                                                                                            |
| T2  | `attach(el, { presence: 'rise' })`; `{ presence: { enter: 'rise', exit: 'none' } }`; `{ hover: { keyframes: { y: -2 } } }`; `{ press: { motion: 'dip' } }`; `{ scroll: { motion: 'parallax', range: ['entry 0%', 'cover 50%'] } }`; `{ triggers: { 'my-state': 'lift' } }` | An unknown key (`hoverr`); `{ presence: { exit: 5 } }`; `{ scroll: { motion: 'parallax', range: 'cross' } }`; `{ scroll: { motion: 'parallax', track: 'container', range: 'cover' } }`; `{ scroll: { motion: 'parallax', range: 'scroll' } }`; `{ hover: { hold: false } }` (not in the slice) |
| T3  | `defineTrigger('my-state', { contract: 'state', watch })` returns the literal type; the three contracts each accept their `watch`                                                                                                                                          | A `contract` outside the three; a state whose `watch` takes a progress                                                                                                                                                                                                                         |
| T4  | `<Motion hover="dip" />`; `<Motion as={Button} press="dip" label="Save" />` keeps `Button`'s props; `<Motion as="a" href="/" hover="lift" />`; `<Motion name="reflow" hover="lift" />`; `onMotionEnd={(event) => event.detail.outcome}`                                    | `<Motion hover={5} />`; `<Motion as="a" hrf="/" />`; `event.detail.outcome` read in `onMotionStart`                                                                                                                                                                                            |
| T5  | `useMotion({ presence: 'rise', present })` returns `ref`, `mounted`, `play`, `binding`; `useMotion('fade', { present })` as today                                                                                                                                          | `useMotion({ presence: 'rise' }, { present })`                                                                                                                                                                                                                                                 |
| T6  | The native attributes of each Udixio component through `as` still pass with the new props present (one case per component, the model's §5.2)                                                                                                                               |                                                                                                                                                                                                                                                                                                |

### 7.4 Weight

- `pnpm --filter @udixio/motion size` (or the project's target) is green: no line of `.size-limit.mjs` has a limit
  (§6.6), `size-report.json` is regenerated and its test passes.
- The step's report has the weight section of §6.6 (f). No figure is a condition of acceptance.

### 7.5 The measures, reported and not judged

Written in `docs/superpowers/reports/2026-11-28-motion-step3-slice.md`, from a script in `packages/motion/bench`
(beside `run.mjs`), in the three engines:

- **The interrupted hover.** A hover on `{ scale: 1.12 }` with `spring.default.spatial` and with `spring.fast.spatial`,
  left at 40 % of its duration. For each of the three candidates of §9.2: the scale at each frame from 100 ms before to
  400 ms after; the velocity (per second) in the last frame before and the first after the interruption; the largest
  change of velocity between two frames. Candidate A is expected to read a velocity near 0 just after [Hyp: review 9,
  B3]; the figures are what the maintainer's choice is checked against.
- **The weight** of §7.4, and what each candidate B and C would add.
- **The first frame of a scroll motion**: with the `drivers` module not yet loaded, `parallax` on an element in view:
  how many frames are painted at rest before the first driven frame, and the size of the jump, on a cold and on a warm
  load.
- **Svelte server content**: the entry replayed on hydration before the change, and its absence after (O5).
- **The scale in a cascade and a sequence** (the model's §7.8, "to check in the code at step 3/8"): whether
  `stagger.ts` and `sequence.ts` multiply their delays and offsets by the scale today. A reading of the code and one
  browser read each; the answer goes in the report for step 4/8, and nothing is changed here.

---

## 8. Doc impact

The rule of `CLAUDE.md` (a change that adds something a user uses updates `apps/doc` in the same change) and the
model's §7.7 ("the docs of the slice say React and HTML for now") against review 11 (the maintainer sees the HTML
writing before it spreads). Resolved by two moments [Design]:

**With the code, before gate 2/3: what is fact, and nothing that teaches the writing.**

| Where                                                             | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/doc/src/pages/motion/fixtures/step3-slice.astro`            | The demo page of §9: out of the navigation, the search index and the sitemap, as `fixtures/components.astro` is [Doc].                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The API page (`scripts/motion-api.groups.mjs`, `motion-api.json`) | One new group, "Triggers and attach (new model: HTML and React)", with the exports of §3; regenerated.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| The Glossary (`motion-glossary.ts`)                               | The words that are now true in code: attach, binding, trigger, the event, state and driver contracts, channel, frame, rest, kept frame, phase. Each says "HTML and React for now" where it names a writing. No word of today is removed.                                                                                                                                                                                                                                                                                                |
| The Glossary, at "frame" and "kept frame"; the README's section   | The costs of a hold, in these three sentences: "A held state and a kept frame are animations that stay on the element: one per property, until the state stops, the frame is replaced or the element is detached." "While a property is held, an inline style the page writes on it is not seen: change it with a motion, or let the state stop first." "In Firefox, a rest that the stylesheet changes while a motion returns to it (a class, a breakpoint, a `:hover` rule) is followed two frames later than in the other browsers." |
| Loading and weight                                                | The three new chunks (`engine`, `states`, `drivers`) and their figures (the page reads `size-report.json`; `core-new` is filtered out of it). One sentence says that the engine loads at the first attach and that a static import of `@udixio/motion/engine` removes the wait (§3.7, §6.2). No sentence gives a budget, and none says that a legacy play is not arbitrated (§6.6).                                                                                                                                                     |
| `packages/motion/README.md`                                       | A section "The new model (preview: HTML and React)": `attach`, the four triggers, the registry's order, in one screen, with a link to the model spec.                                                                                                                                                                                                                                                                                                                                                                                   |
| `docs/motion/reduced-render.md`                                   | The four forms and the defaults of the four triggers, beside the old table.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| The manifest and the MCP's bundled copy                           | Fields added only: `triggers` (name, contract, level, options, default reduced form), `claimLevels`, `spatialProperties`, the new reserved names. Version 1 stays. Both regenerated.                                                                                                                                                                                                                                                                                                                                                    |
| Roadmap page                                                      | Step 3/8 done, and what it covers.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

**Once the maintainer has answered questions 1 and 2 (he has, on 2026-11-29: §11), still inside step 3/8:**

| Page                                                                                                                                                                                          | What                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A new page, "Hover and press" (slug `hover-press`), **in the Triggers section, after On change** (the menu was regrouped on 2026-11-29; until then it was planned in Motions, after Emphasis) | What a state is, the two triggers, the order hover then press, when CSS is enough (the model, §7.1), reduced motion. Examples in `src/examples/html` and `src/examples/react`; the Angular and Svelte readings of the page show one sentence, "Arrives with step 5/8", in place of the example. |
| Presence                                                                                                                                                                                      | One section, "An exit written apart (HTML and React for now)", and the new mark `data-motion-phase` beside the old one.                                                                                                                                                                         |
| Scroll (`_scrub.astro`)                                                                                                                                                                       | One section, "The scroll trigger (HTML and React for now)": the container, the range names, older browsers.                                                                                                                                                                                     |
| Accessibility                                                                                                                                                                                 | The reduced form of the four triggers.                                                                                                                                                                                                                                                          |
| Troubleshooting                                                                                                                                                                               | "My entry jumps back when it ends": the new `release` against the old rule, and which writing has which.                                                                                                                                                                                        |
| `motion-nav.ts`                                                                                                                                                                               | The new page in Triggers, after On change.                                                                                                                                                                                                                                                      |

- **Not shown before step 5/8**: a card on the `/motion` home (its promise is four frameworks); the "Coming from
  Motion" table; anything on app states, `change`, `inView`, `focus`.
- **No page loses a writing**: every page of today keeps its four examples, on the old writing.
- The docs rules apply to every page and to the fixture: Udixio components for every control (`Button`, `Switch`,
  `Slider`, `Tabs`, `Card`), Tailwind classes and theme tokens, no CSS file, looked at in a browser in light and
  dark and under reduced motion. Nothing type-checks `apps/doc`: no public name is renamed by this step, so the grep of
  the model's §7.3 has nothing to find; it is run all the same after the task of §5.3 for `amplitudeOf` and
  `distanceScaleOf`.

### 8.1 The progress trace in the docs

At gate 2/3 the maintainer singled out the trace of §9.6 (the value of an animation drawn frame by frame, its targets
as dashed guides, the interruption as a mark). It becomes a component of the docs [Design]. One rule decides where it
goes: **a trace is drawn where the thing to see is a rate** (a velocity kept, an overshoot, a corner), which the eye
cannot read off the element that moves. Where the eye already reads it (a distance, a duration, a jump at the end, a
value that follows the scroll one to one), the example is the figure and no trace is added.

**The files**, in `apps/doc/src/components/motion/`:

| File                | What                                                                                                                                                                                                                                                                                                             |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ProgressTrace.tsx` | The figure and nothing else: it draws the samples it is given. No clock, no element, no spring.                                                                                                                                                                                                                  |
| `traceGeometry.ts`  | Pure functions: `traceX`, `traceY`, `tracePoints`, `springSamples` (a spring's curve from `springParams` and `springOffset`), `overshoot` (the one `_tokens.astro` has today, moved here and imported back by the page) and `TRACE_READERS` (`scale`, `opacity`: a property name to the function that reads it). |
| `ElementTrace.tsx`  | The live source: reads one property of one element at each animation frame and gives the samples to `ProgressTrace`.                                                                                                                                                                                             |
| `SpringTrace.tsx`   | The precomputed source: a spring token's curve, with the `Tabs` that choose the token.                                                                                                                                                                                                                           |

The fixture's own `Trace` (`motion-fixture-step3-spring.tsx`) is deleted and its three cards use `ProgressTrace`
with `size="compact"`: one trace in the site, not two.

**`ProgressTrace`: props.**

| Prop                   | Type                                            | Meaning                                                                                                             |
| ---------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `samples`              | `readonly { seconds: number; value: number }[]` | The curve. Empty draws the guides alone.                                                                            |
| `window`               | `{ start: number; end: number }`                | The seconds the width spans.                                                                                        |
| `from`, `to`           | `number`                                        | The two values of the guides. `to` is always drawn at 1/4 of the height and `from` at 3/4, whichever is the larger. |
| `fromLabel`, `toLabel` | `string`, optional                              | The words on the guides ("Rest", "Hover"; "0", "Target").                                                           |
| `marks`                | `readonly number[]`, optional                   | Seconds at which a vertical mark is drawn.                                                                          |
| `label`                | `string`                                        | The accessible name of the image.                                                                                   |
| `caption`              | `string`                                        | The sentence under the trace, which is also its text alternative.                                                   |
| `size`                 | `'regular' \| 'compact'`, default `'regular'`   | See the sizes.                                                                                                      |
| `replacement`          | `string`, optional                              | When given, this sentence is shown in the trace's box in place of the `svg`.                                        |

- **Geometry.** `viewBox="0 0 240 96"`, kept. The guides sit at `y = 24` and `y = 72`, so the height spans from
  `from - (to - from) / 2` to `to + (to - from) / 2`: half the travel of room on each side, for an overshoot above
  and a return that passes rest below. No range prop: every trace of the site has its guides at the same two
  heights. The fixture's own range (0.9 to 1.2) goes.
- **Sizes.** `regular`: the figure is `flex w-full max-w-md flex-col gap-2` and the box of the trace
  `relative aspect-[5/2] w-full` (448 by 179 px at most; the column's width at 375 px). `compact`: the box is
  `relative h-24 w-full`, as at the gate. The `svg` is `absolute inset-0 size-full` in both. The box never changes
  size, with samples, without, or with the `replacement`.
- **Tokens.** The curve: one `polyline`, `fill-none stroke-primary stroke-2`. The guides: `stroke-outline`,
  `strokeDasharray="4 4"` (`outline`, not the gate's `outline-variant`: a guide is the target, it is read, and it
  must hold 3:1 on the page). A mark: `stroke-tertiary`. Every stroke has `vectorEffect="non-scaling-stroke"`. The
  guides' words are HTML over the box, not SVG text (which would scale with the box): `absolute left-0
-translate-y-full text-label-small text-on-surface-variant`, at `top-1/4` and `top-3/4`, `aria-hidden` (the
  caption says them). The caption: `text-body-small text-on-surface-variant`, `min-h-10` so that a sentence that
  changes does not move the page. No plate, no border: the trace sits on the page's `bg-surface`, under its stage,
  as at the gate. One series, so one colour.

**`ElementTrace`** (`client:visible`). Props: `target` (a CSS selector, looked up inside the nearest
`[data-trace-scope]`, when the island mounts and again when the scope's children change; the page gives the
example's own selector, the example's source carries nothing for the trace), `property` (a key of `TRACE_READERS`),
`from`, `to`, `fromLabel`, `toLabel`, `label`, `invitation` (the caption before the first recording).

- A **recording** starts at the first `pointerenter`, `focusin` or `pointerdown` on the target when none runs; it
  clears the trace before it. Samples are read in `requestAnimationFrame`, timed on `document.timeline.currentTime`.
  It ends when the value has not changed by more than `TRACE_SETTLE_EPSILON = 0.001` for `TRACE_IDLE_MS = 200` and
  the target has no running animation; the frame loop stops there. No loop runs between two recordings.
- A **mark** is added at each `pointerleave`, `focusout` or `pointerup` that falls inside a recording: the moment a
  state is given back before the value has settled.
- The **window** is `TRACE_WINDOW_SECONDS = 1.5`, from the start of the recording; a longer recording slides it.
- The **caption** is the `invitation` until a recording ends, then one sentence made from its samples: "Scale went
  from 1 to 1.04 in 180 ms, was given back there, and returned to 1 in 320 ms." (no "was given back" clause without
  a mark). It is not a live region.

**`SpringTrace`** (`client:visible`). No prop. `<Tabs variant="secondary">` with `<Tab label="Fast">`,
`<Tab label="Default">`, `<Tab label="Slow">`, flush above the trace; the curve is `spring.<speed>.spatial` in the
document's scheme (`data-motion-scheme` on `<html>`, watched; `expressive` on the server), from 0 to 1, sampled every
`SPRING_TRACE_STEP_MS = 8`. `from = 0`, `to = 1`, `fromLabel="0"`, `toLabel="Target"`. The window is the same for
the three tabs: 0 to the settle time (`springSettleTime`, epsilon 0.001) of the slow spring, rounded up to 100 ms, so
that the three are compared on one axis. The caption is computed: "`spring.fast.spatial`, expressive: passes its
target by 10 % after 150 ms and settles in 450 ms." (the figures are the spring's, not these); when the overshoot
rounds to 0 %, "reaches its target without passing it and settles in … ms". The effects springs have no tab: they
never pass their target, and the text says so.

**Where one is drawn now.** Never more than one in a section.

| Page                                                                          | Trace                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Hover and press", the section that says what a state is                      | One `ElementTrace` under the section's example, in the React and the HTML readings: `property="scale"`, `from` and `to` the example's rest and hover scales, `fromLabel="Rest"`, `toLabel="Hover"`, `label="The card's scale, frame by frame"`, `invitation="Hover the card, then leave before it settles: the curve turns without a corner."`. The Angular and Svelte readings, which have no example, have no trace. |
| Tokens, "Which spring to use"                                                 | One `SpringTrace`, after the section's first paragraph and before its table.                                                                                                                                                                                                                                                                                                                                           |
| Presence ("An exit written apart")                                            | None: two timings, which the text and the example say.                                                                                                                                                                                                                                                                                                                                                                 |
| Scroll ("The scroll trigger")                                                 | None: the value follows the scroll one to one, and the element shows it.                                                                                                                                                                                                                                                                                                                                               |
| Accessibility (the reduced form of the four triggers)                         | None: a reduced form has no curve.                                                                                                                                                                                                                                                                                                                                                                                     |
| Troubleshooting ("My entry jumps back when it ends")                          | None: a jump is seen on the element, and the page is read for its fix.                                                                                                                                                                                                                                                                                                                                                 |
| Every other page, the `/motion` home, the other sections of "Hover and press" | None at this step.                                                                                                                                                                                                                                                                                                                                                                                                     |

**Reduced motion.** The trace never animates itself: no drawing-in, no transition between two curves, a tab redraws
at once. So only its content changes.

- `ElementTrace`: reduced is read as the runtime reads it (`watchMotionPolicy`; with no choice on `<html>`,
  `watchSystemReducedMotion`). When it is on, no recording runs and `replacement` is "Reduced motion is on: a state
  is applied and given back at once, so there is no curve to draw." (`text-body-medium text-on-surface-variant`,
  centred in the box, which keeps its size); the caption is empty. It is the gate's rule for 2/4, kept.
- `SpringTrace`: unchanged. It draws what a token is, not something that plays.

**Dark.** No colour of its own: `primary`, `outline`, `tertiary`, `on-surface-variant` on `surface`, so the dark
scheme is the same figure. Looked at in both: the curve and the guides against `bg-surface` (and against
`bg-surface-container-low` nowhere: a trace is not put on a stage).

**Accessibility.** `<figure>`; in it the box with `<svg role="img" aria-label={label} aria-describedby={captionId}>`
and the `<figcaption id={captionId}>`. The caption is the text alternative and is visible to everyone: it always
states what the curve shows, with its figures (the two sentences above), never "a chart of…". With the
`replacement`, there is no `svg`, and the sentence is plain text. The trace has no control of its own and takes no
focus; the `Tabs` of `SpringTrace` are the Udixio component, with its keyboard. Nothing is said by colour alone: the
mark is a line, the guides are dashed and named.

**Tests** (`apps/doc/tests/`, one file, run alone): the geometry and `springSamples` by their values; on "Hover and
press", a hover draws points, a leave before the end adds one mark and the caption names both moves, and under
`data-motion-policy="reduce"` there is the sentence and no `svg`; on Tokens, each tab changes the points and the
caption, and `aria-describedby` resolves to the caption. The demo's own suite is run again after the fixture takes
the component.

---

## 9. The demo for the maintainer (gate 2/3)

One page, `/motion/fixtures/step3-slice`, built from `src/examples/html/motion-fixture-step3.html` and
`src/examples/react/motion-fixture-step3.tsx`. Four sections, each answering one thing. Every control is a Udixio
component. A bar at the top, sticky, holds what applies to the whole page: a `Switch` "Reduced motion" (it sets
`data-motion-policy` on the document), and a `Slider` "Speed" with the stops 0, 0.25, 0.5, 1, 2, 4 (it sets
`--udx-motion-scale` on the page's main element; 4 is the slow motion the new rule allows).

Two things the page says in words, so that they are not taken for defects:

- **"Speed" above 1 slows the new writing only.** The old path is bounded to 1 until the tasks after gate 2/3 (§5.3),
  so the legacy lists of 9.1 and 9.3 and the right-hand card of 9.4 do not slow down. A caption under the slider says
  it, and each legacy block carries the label "old writing: not slowed above 1".
- **The cards that carry `hover` and `press` are plain `article` elements styled with theme tokens, not Udixio `Card`s.**
  Until `reserveMotion` works by channel (step 5/8), a state on a component that animates the same property itself is
  only reported by `checkSources` (§3.3); whether `Card` animates its own `scale` was not checked. The controls of the
  page (`Button`, `Switch`, `Slider`, `Tabs`) are Udixio components, and none of them carries a state of the demo. One
  React example of 9.1 shows `<Motion as={Card}>` only if the implementer has read `Card`'s style and controller and
  found no `scale` or `translate` of its own.

### 9.1 The slice, in HTML and in React

Two columns, "HTML" and "React", the same content, each with its source under it (the real example file, as the docs
show sources).

- A list of cards with two `Button`s, "Add" and "Remove": a card enters with `rise` and leaves with `fade`, written
  apart.
- Each card lifts on hover (`lift`, `scale: 1.04`) and dips on press (`dip`, `scale: 0.96`): the two states on one
  property.
- Each card holds an image that drifts with the scroll of a scrolling panel (`parallax`, `container` set).
- Under the hovered or focused card, a live line reads the registry: `scale: press (7) over hover (5)`, from
  `claims()`. It is what makes the arbitration visible, not only felt.
- What he should try, written on the page in one line: hover, hold the press, release while still over, leave; then the
  same with the keyboard; then with "Reduced motion" on.

### 9.2 The spring of a held state (question 3)

Three cards side by side, the same hover (`scale: 1.12`, large on purpose), one candidate each:

|     | Candidate             | What it is                                                                                                                                                                                                                                                                                                                          | Cost                                                                       |
| --- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| A   | The `linear()` easing | What the slice ships: a WAAPI animation whose easing is the spring's curve. An interrupted hover starts again at zero velocity.                                                                                                                                                                                                     | None: it is there. On the compositor.                                      |
| B   | The JavaScript spring | The spring of the gestures and the values (`stepSpring`, one write per frame): it keeps its velocity when its target changes [Doc: `spring-step.ts`, `spring-number.ts`].                                                                                                                                                           | A frame loop per moving state; on the main thread; bytes measured in §7.5. |
| C   | The sampled spring    | A WAAPI animation whose keyframes are the spring sampled from the current value **with the current velocity**, as the layout engine samples a flight that is interrupted (`springOffset` takes a velocity; `sampleFlight`, `velocityOf` [Doc: `spring.ts`, `layout/flight.ts`]). It keeps the velocity and stays a WAAPI animation. | The sampler in the core; bytes measured in §7.5.                           |

- A `Button` "Interrupt at 40 %" runs, on the three cards at once, a hover and a leave at 40 % of the way, and a
  `Switch` "Repeat" loops it. With "Speed" at 4 the difference is seen without effort.
- Under each card, the trace of its scale over the last second (one line per candidate, drawn in an inline SVG with
  theme tokens) and two figures: the velocity just before and just after the interruption. The kink of A is a corner in
  the trace.
- A `Tabs` picks the spring: `spring.fast.spatial` (the default of a state) or `spring.default.spatial`.
- B and C are fixture code, in the examples folder, each written as a `StateTween`: the demo proves at the same time
  that the tween is replaceable. They are not exported by the package.
- **C samples in real time** [Design; Task 29/35]. Sampled at 60 keyframes per second of the spring's own time, as
  the layout samples a flight, C has one keyframe every 66 ms at a speed of 4, and its first segment averages the
  deceleration it is meant to show: the velocity kept at the interruption read 0.58 of the true one. C takes its
  samples at 60 per second of **real** time (the duration multiplied by the scale), bounded by a named constant,
  so that what it keeps is the spring's velocity at any speed. The layout's own sampling is not changed at this
  step; if C ships, the two share one sampler and one rule (Task 35/35, part 2/4).
- **What "keeps its velocity" is measured against** [Design; Task 29/35's figures]. The velocity read from frames
  (a difference between two frames at 60 Hz) just after an interruption is not the velocity just before it, even
  for a perfect spring: the target has changed, and the spring already decelerates within the first frame. Read
  through that measure, the same spring continued analytically from the same state gives 0.52 of the velocity
  before at speed 1 and 0.89 at speed 4 (`spring.fast.spatial`) [Test]. **So each candidate is compared with that
  continuation, not with the velocity before**: "kept" is the velocity after, divided by what the spring alone
  would show after, through the same measure. The ideal is 1.
  - Measured [Test: `38fd97f0`, `d811a74d`]: C 0.98 and 0.99 (0.51 of 0.52, 0.88 of 0.89); B 0.77 and 0.82; A
    below zero (it restarts from rest, towards the new target).
  - The page's test (Task 33/35): C keeps at least 0.9 at speeds 1 and 4; B at least 0.7; A less than 0.2. The
    figures under each card are "Velocity before", "Velocity after" and "Kept", the last as a percentage of the
    ideal.
- **B needs `stepSpring`**: `stepSpring` and `SpringState` are exported from `@udixio/motion/gesture`, the entry
  whose chunk already holds them, so the export costs nothing. They are public like everything else; the API page
  and the README name them at Task 31/35. Where the spring's tools live for good is the business of the step that
  splits the gestures (7/8).
- **One slot, three cards** [Design; the visual design of §9.6]. The slot holds one tween for the page, and "Interrupt
  at 40 %" runs the three cards at once. So the page installs one tween that looks at `request.element`: B's card
  gets B, C's card gets C, and **for every other element it returns `undefined`, which means "not mine"**: the
  registry then plays the transition itself, which is candidate A. `StateTween` may therefore return
  `MotionHandle | undefined` (§3.4); it is what lets a page give a tween to some elements only, and it keeps A's
  card, and every card of §9.1, on the code that ships and not on a copy of it. The registry's side is a few bytes
  of `claims.ts`, in Task 29/35.
- **Recommended: C** [Design]: it answers the reproach (the velocity is kept, as Motion keeps it) without giving up
  WAAPI, and the code it needs already exists in the layout chunk. If he picks it, it ships in the `states` entry
  (§3.4), not in the core. To be confirmed by the figures of §7.5 and by his eye.
- The same answer settles the engine sentence of `CLAUDE.md` and the fate of the `css` and `animejs` providers (the
  model, §8, question 3): the page restates the recommendation in two lines, with no demo of its own.

#### After gate 2/3: C ships, and the review of `52afc4d0`

The maintainer picked C: "held states keep their velocity". It shipped as `springStateTween` (`52afc4d0`), for a
uniform `scale` only. The review's seven questions are decided here [Design]; §4.4 gives the fix round (Task 35/35,
part 2/4, fix round 1/1). Weight is an alert at this round, never a reason to drop a behaviour (the maintainer,
2026-11-29).

1. **C is vector-valued: every component of `translate`, `scale`, `rotate` and `opacity` has its spring.** The
   choice was "held states keep their velocity", and the common hover is a lift (`{ y: -4 }`): a tween that keeps
   it for a uniform scale alone does not do what was chosen. One request is still one WAAPI animation (§3.4, one
   animation per property); each of its keyframes holds every component at that instant.
   - A value is read as a list of numbers with their units (`0px -4px`, `1.04 1`, `10deg`, `0.5`). One table,
     `SPRING_PROPERTIES`, gives per property what `none` is, what a missing component is, and how a live end
     composes (point 4):

     | Property    | `none` | A missing component    | Live end (point 4)              |
     | ----------- | ------ | ---------------------- | ------------------------------- |
     | `translate` | `0px`  | `0px`                  | add, the difference to the rest |
     | `scale`     | `1`    | `y` is `x`; `z` is `1` | add, the ratio to the rest      |
     | `rotate`    | `0deg` | none: one angle only   | declined: candidate A           |
     | `opacity`   | none   | none: one number       | declined: candidate A           |

   - **It declines, and the registry plays candidate A**, for: a timing that is a curve (a curve has no velocity to
     keep); a property outside the table; a keyframe that carries `easing` or `composite`; two ends whose
     components differ in unit (`%` against `px`) or that cannot be read (a `rotate` with an axis, a keyword); a
     value that is not finite; a scale that is zero, negative or not finite (point 2); more than two keyframes, or a
     keyframe whose `offset` is not that of an end (the contract of §3.4 is "the current values, then the target; or
     the current values alone", and a state plays its last keyframe only: anything else is not a request the
     registry makes, and the tween does not guess what it means); an element without `animate`. Declining is per request, whole: never one component
     of a property on the spring and another on the easing. A live end of `rotate` or `opacity` declines too
     (point 4). The docs name the four properties and say the rest
     starts from rest velocity (§8).
   - **One duration per animation**: the longest settle time of its components, each read with the tolerance of its
     unit (`SPRING_TOLERANCES`: `px` 0.5 and unitless 0.001, the two the layout flight uses; `deg` 0.1; any
     other unit 0.001).
   - **The velocity of a handle has its components**: `MotionHandle.velocity` gains an optional
     `components?: Readonly<Record<string, readonly number[]>>`, per WAAPI property, in the unit of each component
     per second of real time. `value` stays the first component of the first property, so that a tween that reads
     one number (candidate B) is unchanged. The tween that interrupts starts each component with the matching one
     of `interrupted.handle.velocity.components`, else with `value` for the first component, else at rest. It is
     on the contract, not in a private map of the tween, because the layout reads it too (point 5) and a page's
     tween must be able to give it.
   - **What the handle answers**: the spring's velocity at its current time, paused or not (a paused transition
     that is replaced hands over the velocity of the instant it shows, which the tests use); zero during its delay
     and once it has finished; negated after `reverse`; frozen at `cancel()`, whoever cancels.
2. **One sampler, `src/spring-samples.ts`, a module of its own.** `state-tween.ts` and `layout/flight.ts` both
   import it and neither holds a copy: the build puts a module shared by two entries in one chunk, so neither the
   `states` nor the `layout` line pays it twice, and the core does not import it (the check: the `core` line does
   not move). It holds `sampleSpring(params, { from, to, velocity }, seconds, count)` (the `count + 1` values of
   one component, the last exactly `to`) and `springSampleCount(seconds, scale)`; the layout's `sampleCount` and
   the loop of `sampleFlight` go.
   - **The rule: a density of the spring's own time, 60 keyframes per second of it times the scale kept between 2
     and 8** [Design; amended after `ff01750c` and `0877f1c0`].
     `count = max(ceil(seconds × SAMPLES_PER_SECOND × clamp(scale, MIN_SAMPLED_SCALE, MAX_SAMPLED_SCALE)), MIN_SAMPLES)`,
     with `SAMPLES_PER_SECOND = 60`, `MIN_SAMPLES = 8`, `MIN_SAMPLED_SCALE = 4` and `MAX_SAMPLED_SCALE = 8`: between
     240 and 480 keyframes per second of the spring's own time. One expression, continuous in the scale:
     - **from 2 to 8** it is 60 per second of real time, one keyframe per frame, the rule of Task 29/35;
     - **under 2** it stays 120 per second of the spring's own time, which is what draws the curve. A frame of a
       fast motion spans several segments and does not start on a keyframe, so it reads chords of the curve. The
       measures, first real frame, as a share of the analytic one [Test]: with `min(scale, 8)` alone, 0.889
       (`spring.fast.spatial`) and 0.641 (`spring.default.spatial`) at 0.25 (`ff01750c`); with a floor of 60 per
       second of the spring, 0.868 half a segment off and 0.798 a quarter off for the default spring at 0.25
       (`0877f1c0`); with 120, 0.963 and 0.928 at 0.25, and 0.05 passes;
     - **above 8** it stays 480 per second of the spring's own time: a segment is about 2 ms of the spring, and
       scales 16 and 64 keep at least 0.95 [Test: `ff01750c`].
     - Not taken: `120 × clamp(scale, 1, 8)`. It doubles the keyframes from 2 upwards, where one per frame already
       passes, up to 4800 for one animation. Not taken: a density that follows the stiffness. The softer spring
       is the one that failed, so a density proportional to the frequency goes the wrong way, and the layout would
       get a count that depends on a token. Not taken: 480 under a scale of 1, a second regime glued at 1.
     - **If the test below fails**, `MIN_SAMPLED_SCALE` doubles (4, then 8) until it passes, and the report gives
       the figures: the rule keeps its form, and at 8 it is a constant 480 per second of the spring. No other
       change is made without the designer.
     - `timeScaleIn` has no upper bound and the count no longer follows it: with `springSettleTime` bounded at 5 s
       [Doc: `spring.ts`], an animation has at most 2400 keyframes, at any scale. The fixed cap of 1200 went.
   - [Test] in Node, on the sampler alone: for `spring.fast.spatial` and `spring.default.spatial`, interrupted at
     40 %, the mean velocity of the first real frame read on the samples is at least 0.9 of the analytic one at
     scales 0.05, 0.25, 1, 2, 4, 16 and 64, with the frame starting on a keyframe, a quarter and half a segment
     after one.
   - **When there is nothing to play** (`seconds` is 0: every component at its target with no velocity), the count
     is 1: two keyframes, a duration of zero, and the handle finishes at the next frame, so the registry creates
     its hold then. The tween does not decline here: candidate A would play the token's whole duration for no
     movement. A component at its target **with** a velocity is sampled like any other.
   - **A scale that is zero, negative or not finite: the sampler answers, the tween declines** [Design; after
     `ff01750c`]. `springSampleCount` is a pure function and returns 1 for it, never `NaN`. `springStateTween`
     declines the request: candidate A then ends at once (its duration is the token's times the scale, zero), which
     is the same result, and the tween's velocity, which divides by the scale, is never read. The two are not in
     conflict: the first is the bound of a function, the second is who plays.
   - **For the layout** a flight at a scale of 2 or under has 120 keyframes per second of its spring, where it had
     60 capped at 90; in slow motion the count grows up to four times more, and its content plan follows the same
     count. It costs frames' work, no bytes. The time of one `flush` with twenty-four content nodes, at scales 1
     and 8, is measured and reported, not judged (§7.5).
3. **The tween's curve is checked against `spring.ts`, never against the tween.** The twin of
   `states-interruption.browser.spec.ts` plays the shipped tween, so I1 to I4 are blind to the sampler; they keep
   their use, and the twin's docstring says it: "It checks what the registry adds to the tween (which claim is
   shown, the hand-over of the interrupted transition, the order of the cancels, no jump at a swap): the element
   and its twin go through the same tween in the same tasks. It does not check the tween's curve or its velocity:
   the Kept tests do, against `springOffset` and `springVelocity`."
   - **The oracle of a chain** (`states.browser.spec.ts`, at speeds 1 and 4, no import of `state-tween.ts` or
     `spring-samples.ts`): hover; pause the transition at the time `t1` where the analytic spring from rest is at
     40 % of its way, and read `s1`, `v1`; leave; pause the return at the time `t2` where the analytic return from
     `(s1, v1)` is at 40 % of its way back, and assert the value shown is that spring's at `t2` to three decimals
     (the position, mid-curve, of a sampled spring that started with a velocity); `v2` is `springVelocity` there;
     hover again; the first frame of the second hover gives "Kept" against
     `1.12 + springOffset(params, s2 - 1.12, v2, seconds)`, at least 0.9.
   - The same single-hop Kept test runs for a lift (`{ y: -40 }`, read on `translate`) and for a scale of two
     different axes, so that the vector path has its own oracle.
4. **A live end stays live: the return is written as an offset from the rest, composed by addition.** With one
   keyframe, 52afc4d0 read the rest once and aimed at it, so a rest that changes during the return (a class, a
   breakpoint, a driver or a legacy animation under it; S 3/10) was ignored until a jump at the end: a regression
   on candidate A. Sampling again on a change would need a read of the computed style at every frame, which is a
   frame loop, the thing C avoids.
   - For a request with one keyframe the tween reads the rest once (the computed value, after the replaced
     transition is cancelled), samples each component as its **offset from that rest** (the difference; for
     `scale` the ratio), ending at the neutral value (`0px`, `0deg`, `0`; `1` for `scale`), and plays it with
     `composite: 'add'`. The browser adds it to whatever is under at each frame: the element follows a rest that
     moves at once, and the offset decays as the spring does. When it ends, nothing is left, as §3.4 says.
   - `add` sums `translate` per axis and multiplies `scale`, the same in the three engines [Test: S 7/10, spike
     report §2.1]. **S 11/11** (`engine-facts.browser.spec.ts`) measured `rotate` and `opacity` the same
     way, over a rest that a class changes and over a lower animation that moves [Test: Firefox 9/9, WebKit 9/9,
     Chromium 8/9].
   - **A live end of `rotate` or `opacity` declines: the registry plays it, candidate A** [Design; ruling on
     S 11/11]. In Chromium, `rotate` added over an underlying animation that moves shows the offset multiplied by
     what is left of the underlying's progress (11.25° for 67.5°). A negative `opacity` offset is clamped to zero
     before the sum in Firefox and WebKit (−0.3 on 0.5 shows 0.5; Chromium shows 0.2), and a state that dims has
     a negative offset for its whole return, not only at an overshoot. So addition is kept for the two properties
     where the three engines agree, `translate` and `scale`, and the rule is by property, the same in every engine:
     no engine test, no sign test on the samples.
     - What is lost: the return to rest of a `rotate` or an `opacity` starts at rest velocity, and so does a
       hover that interrupts that return (A's handle gives no velocity). Their arrivals and their returns to a
       covered state or a kept frame have two keyframes and stay on the spring.
     - Not taken: sampling `rotate` towards the rest read once. It keeps the velocity and ignores a rest that
       moves until a jump at the end; a position that is wrong is worse than a velocity that restarts (the same
       reason as Firefox's ruling 1/3 of §4.4). Not taken: clamping the `opacity` offsets, which changes the
       curve of a dimming state in two engines out of three.
     - S 11/11 keeps the two failing reads as recorded facts, expected as measured per engine, so that an engine
       that fixes one is seen; the table's column is revisited then.
   - A rest component of zero for `scale` has no ratio: that request declines.
   - A request with two keyframes (a return to a covered state's frame or to a kept frame, an arrival) is absolute,
     `composite: 'replace'`, as today: its target is the registry's data and does not move.
   - Compared with A: A mixes the start value with the live rest by the progress of its easing; C adds a decaying
     offset to it. Both end on the live rest with no step. Firefox's two frames of §4.4 (ruling 1/3) apply to both.
5. **A flight that starts during a state's transition takes its velocity: done in this round** (§3.9, which is
   amended). `ClaimRegistry.settle(channels)` returns the velocity each settled channel had, per second of real
   time, read before the transition is finished: `Partial<Record<Channel, number>>`, from
   `velocity.components` of the transition's tween handle (the components of `translate` are `x` and `y`, those
   of `scale` `scaleX` and `scaleY`, in the order of `channelsOfProperty`), and only when its source is
   `'exact'`: a transition that candidate A played gives nothing, and the flight starts at rest velocity as today.
   `settleClaims` returns the same, or `undefined` without a registry.
   - `layout/flush.ts`: the element's velocity for the plan is what it carried from its own flight, plus what
     `settleClaims` returned multiplied by the element's motion scale (a flight's velocity is per second of the
     spring's time), on the four fields. `isNegligible` then decides as for any carried velocity, so a flight
     whose frames are equal still flies when the state was moving.
   - Nothing changes for `retarget`: a state that changes during a flight is applied at once (§3.9) and has no
     transition to settle.
   - **L3b and L4d are compared over one window**, from the start of the state to the end of the flight, with one
     analytic reference built in the test from `spring.ts`: the state's spring until the removal (paused and
     sought to 40 %, as the Kept test does, so that `(s, v)` is exact), then the layout's spring
     (`spring.default.spatial`) from the place on the screen with that velocity. `expectNoJump` by timeline time,
     and "Kept" on the first frame of the flight at least 0.9. The three windows of Task 27/35 go.
6. **A page opts out with `setStateTween(null)`, before or after the entry loads.** The slot has three states:
   never set, a tween, and `null` ("the registry's own path", candidate A). `setStateTween(tween: StateTween |
null)` records the page's choice; `defaultStateTween(tween)` (new, in `player.ts`, on `EngineApi`) gives the
   tween used while the page has chosen nothing, and is what the `states` entry calls; `stateTween()` returns the
   page's tween, else the default, and `undefined` when the page chose `null`. `setStateTween(undefined)` is no
   longer accepted (nothing is published: no deprecation). The shipped spring comes back with
   `setStateTween(springStateTween)`. The slot's `Symbol.for` key takes a new version, since its content changes.
7. **Everything a variant needs is exported from `@udixio/motion/states`**, whose chunk holds it, so candidate B
   and any tween of a page copy nothing:
   - from `state-tween.ts`: `springStateTween`; `SPRING_PROPERTIES`, `SPRING_TOLERANCES`;
     `readSpringValue(property, value)` (the numbers and units of a value, `none` and the missing components
     resolved; replaces `scaleValue`); `springEndsOf(element, keyframes)` (per property: from, to, and whether
     the end is live; replaces `scalesOf`); `startVelocities(interrupted, ends, scale)` (replaces
     `startVelocity`); the types `SpringValue`, `SpringEnds`, `ComponentSpring` (replaces `ScaleSpring`);
   - from `spring-samples.ts`: `sampleSpring`, `springSampleCount` and its three constants;
   - from `spring.ts`: `springOffset`, `springVelocity`, `springSettleTime`, `SpringParams`, which the `layout`
     entry also exports (the same functions; a tween must not load the layout to read a spring);
   - `schemeOf(element)` moves to `tokens.ts` and is exported from the main entry; `player.ts` and
     `state-tween.ts` use it. The eight other copies of that line on the old path are left to step 5/8.
   - The fixture (`motion-fixture-step3-tweens.ts`) deletes its copies and imports these; its B stays a scale.

### 9.3 The HTML writing (question 1)

Two live lists, the same result on screen, each with its markup above it:

- "Today": `<li data-motion="slide reflow">`.
- "New": `<li data-motion-presence="rise" data-motion="reflow">` in the slice, and under it, greyed and labelled "at step
  5/8", the complete line `<li data-motion-presence="rise" data-motion-layout>`.
- A third block, "What the old writing cannot say": `data-motion-hover="lift" data-motion-press="dip"`, live, with the
  exit written apart (`data-motion-presence-exit="fade"`).
- One sentence: a name no longer says when it plays, so the attribute says it.

### 9.4 The scale at 0.5 (question 2)

Two cards that enter side by side with the same motion, a rise of 120 px (large on purpose), and a `Button` "Replay":

- Left, "Durations (the new rule)": the new path. At 0.5 it travels its 120 px in half the time.
- Right, "Amplitude (today)": the legacy path, untouched until gate 3/3. At 0.5 it travels 60 px in half the time
  [Doc: README, "Document motion scale"].
- Its own `Tabs` sets the scale of this section: 1, 0.5, 0.25.
- Under each, the two figures read from the run: distance travelled and time taken.
- One sentence under both: which one a setting between 0 and 1 should mean, a faster motion or a smaller one.

### 9.5 Before it is shown

The implementer criticises the page before the hand-off (`CLAUDE.md`): light and dark; "Reduced motion" on (every
section still makes sense: 9.2 says that nothing springs under reduced motion); a narrow viewport; the keyboard path of
9.1; no layout shift when a trace updates. The control session then walks the maintainer through 9.3, 9.4, 9.2 in that
order: the two writings he has not seen first, the engine last.

### 9.6 Visual design

Decided before Task 32/35, for the three briefs. Tailwind classes and theme tokens only, no `.css`, no `<style>`;
every control is a Udixio component of `@udixio/ui-react`; the examples are React and HTML (this fixture is the one
page that has no Angular and Svelte reading: the slice has none).

**What the page is for, now.** Questions 1 and 2 are answered (§11); question 3 is open. The page shows the four
things in the order a visitor meets them, and says on each section where it stands. The spring is the section that
asks something; the two answered ones are there to be confirmed with the thing in front of him.

**The frame.** `MotionPage` with `docSidebar={false}` and `noindex`, as `fixtures/step3-react.astro`. Inside, one
column, `mx-auto max-w-7xl px-4 md:px-8`, the sections separated by `py-12 md:py-16` and a `Divider`. No card
around a section: the background is `bg-surface`, the stages are `bg-surface-container-low`, the things that move
are `bg-surface-container-high` or `bg-primary-container`. Corner radii: `rounded-3xl` for a stage, `rounded-2xl`
for a card that moves, `rounded-xl` for a code line and a figure.

**The page's head** (not sticky): the title "The motion slice, step 3/8" (`text-headline-small`), one sentence
(`text-body-large text-on-surface-variant`): "Four things to look at, each with the answer it got." (was "… One of them is a question." until gate 2/3), and the caption
of the bar, "Speed above 1× slows the new writing only." (`text-body-small`).

**The bar**, sticky (`sticky top-0 z-10 border-b border-outline-variant bg-surface-container`), one island:

| Part           | Component and props                                                                                                                                                                                                                                                   | Notes                                                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Section nav    | `<Tabs variant="secondary" scrollable selectedTab={current}>` with four `<Tab label>`: "The slice", "The spring", "HTML writing", "The scale"                                                                                                                         | Choosing one scrolls to its section (`scrollIntoView`, instant under reduced motion); the section in view sets `selectedTab`. From `md` up only.             |
| Reduced motion | `<Switch checked={reduced}>` with a visible label "Reduced motion" (`text-label-large`), tied to it by `aria-labelledby`                                                                                                                                              | Sets `data-motion-policy="reduce"` on `<html>`.                                                                                                              |
| Speed          | `<Slider min={0} max={5} defaultValue={3} marks={[0, 0.25, 0.5, 1, 2, 4].map((stop, index) => ({ value: index, label: String(stop) }))} valueFormatter={(index) => STOPS[index] + '×'}>`, no `step`, under a label "Speed" followed by the current value ("Speed 1×") | The slider's value is the **index** of the stop, so the six uneven stops are six even marks; `onChange` writes `--udx-motion-scale` on `main`. Width `w-72`. |

- At 1280 px: one row, `flex items-center gap-6`: the `Tabs` on the left (`flex-1`), then the switch with its
  label, then the slider.
- At 375 px: the `Tabs` are not shown (the page is short enough to scroll, and the bar must stay low); the bar is one
  row, the switch with the label "Reduced" and the slider taking the rest (`flex-1`), its marks' labels kept.

**A section's head**, the same four times: an eyebrow (`text-label-large text-on-surface-variant`: "1/4 · The
slice"), the question as the heading (`h2`, `text-title-large`), one sentence (`text-body-large`), and a status in
words on the eyebrow's line, right-aligned (`text-label-medium`, `rounded-full px-3 py-1`,
`bg-tertiary-container text-on-tertiary-container` for the open one, `bg-surface-container-highest
text-on-surface-variant` for the others). It is text, not a control.

| Section         | Eyebrow and status                                           | Heading                                     | Sentence                                                                                                                |
| --------------- | ------------------------------------------------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `#slice`        | "1/4 · The slice" · "To try"                                 | "Does it feel right, in HTML and in React?" | "Hover, hold the press, release while still over, leave. Then the same with the keyboard. Then with Reduced motion on." |
| `#spring`       | "2/4 · The spring" · "Open question"                         | "Which spring should a held state use?"     | "Three ways to play the same hover. Interrupt them and look at the corner."                                             |
| `#html-writing` | "3/4 · HTML writing" · "Answered: one attribute per trigger" | "Is one attribute per trigger the writing?" | "A name no longer says when it plays, so the attribute says it."                                                        |
| `#scale`        | "4/4 · The scale" · "Answered: durations"                    | "Between 0 and 1, faster or smaller?"       | "The same rise, at the same setting, under each rule."                                                                  |

**1/4, the slice.**

- 1280 px: `grid grid-cols-2 gap-8`, a column "HTML" and a column "React" (`text-title-medium`). 375 px: one column,
  and a `<Tabs variant="secondary">` with `<Tab label="HTML">` and `<Tab label="React">` above it chooses which is
  shown (both stay mounted, the other is `hidden`).
- In a column, from the top: a row of two buttons, `<Button size="small" label="Add" />` and
  `<Button size="small" variant="outlined" label="Remove" />` (in the HTML column the same two, which act on the
  HTML list from outside it); the scrolling panel (`h-96 overflow-y-auto rounded-3xl bg-surface-container-low p-4`)
  with the cards in `grid gap-3`; the live line; the source.
- A card is an `article` (`flex items-center gap-4 rounded-2xl bg-surface-container-high p-4`, `tabindex="0"`): on
  the left the image in a `size-24 overflow-hidden rounded-xl` frame, drifting with the panel's scroll; on the right
  a title (`text-title-medium`) and one line (`text-body-medium text-on-surface-variant`). It is the element that is
  itself the animation, so it is native (§9, second point).
- The live line sits under the panel in a row of fixed height (`min-h-6`), `font-mono text-body-small`:
  "scale: press (7) over hover (5)", or "scale: at rest" (`text-on-surface-variant`) when no card is hovered or
  focused. It never changes the height of the column.
- The source is the example file, in the site's code block, `max-h-80 overflow-auto`, under a
  `text-label-large` "Source".
- Legacy blocks, here and in 3/4, carry "old writing: not slowed above 1×" (`text-label-medium
text-on-surface-variant`) beside their title.
- Live: the lists, the states, the scroll, the line. Fixed: the source.

**2/4, the spring.**

- The controls, one row at 1280 px (`flex flex-wrap items-center gap-4`): `<Tabs variant="secondary">` with
  `<Tab label="Fast (a state's default)">` and `<Tab label="Default">`; `<Button label="Interrupt at 40 %" />`;
  `<Switch>` with the label "Repeat". At 375 px they stack: the tabs, the button at full width, the switch.
- Under them `grid grid-cols-3 gap-6` (375 px: one column, `gap-10`). A column, from the top:
  - its name (`text-title-medium`): "A · linear() easing", "B · JavaScript spring", "C · sampled spring", and under it
    its cost in one line (`text-body-small text-on-surface-variant`): "What ships. Restarts at zero velocity.",
    "Keeps its velocity. One frame loop per moving state.", "Keeps its velocity. Still a WAAPI animation.". C carries
    "Recommended" in the status style of a section's head;
  - the stage (`grid h-48 place-items-center rounded-3xl bg-surface-container-low`) with one card, an `article`
    (`h-24 w-40 rounded-2xl bg-primary-container text-on-primary-container`, the words "Hover me",
    `text-label-large`), which also answers the pointer directly;
  - the trace: an inline `svg` with a fixed `viewBox="0 0 240 96"` and `class="h-24 w-full"`, so that it never
    moves the layout: two dashed guides for rest and for the frame (`stroke-outline-variant`), the scale over the
    last second as one `polyline` (`fill-none stroke-primary`, 2 px), and a vertical mark where the interruption
    happened (`stroke-tertiary`). One series per chart, so one colour; the three charts share their axes;
  - three figures side by side (`grid grid-cols-3 gap-3`), each a `rounded-xl bg-surface-container-highest p-3` with
    a label (`text-label-medium text-on-surface-variant`: "Velocity before", "Velocity after", "Kept") and the
    number (`text-title-medium tabular-nums`: the first two in scale per second, "Kept" as a percentage of what the
    spring alone would keep, §9.2; "—" before the first run). Under the grid of the three columns, one line says
    what "Kept" is: "Kept compares each card with the same spring left to itself: 100 % is a spring that never
    lost its velocity."
- Under the grid, the recommendation in two lines (`text-body-medium`): "C keeps the velocity and stays a WAAPI
  animation; its sampler already exists for the layout. If it is chosen, it ships with the states, not in the
  core." and "The same answer settles which engine plays motions: WAAPI, with anime.js kept for the SVG morph and
  the easings."
- Live: the cards, the traces, the figures. Fixed: the names, the costs, the recommendation.
- Under "Reduced motion": the button is `disabled`, the traces are replaced, in place and at the same height, by
  one line (`text-body-medium text-on-surface-variant`): "Nothing springs under reduced motion: a state is held and
  given back at once. Turn it off to compare."

**3/4, HTML writing.**

- 1280 px: `grid grid-cols-2 gap-8` for "Today" and "New", then the third block at full width. 375 px: one column.
- A block, from the top: its title (`text-title-medium`); its markup, one line per writing, in
  `rounded-xl bg-surface-container-highest p-3 font-mono text-body-medium` (the line "at step 5/8" under "New" is
  `text-on-surface-variant`, with that label before it in `text-label-medium`); its live list of three items
  (`grid gap-2`, each `rounded-2xl bg-surface-container-high p-4`).
- One pair of buttons above the two lists drives both at once, so that the same gesture is compared:
  `<Button size="small" label="Add to both" />` and `<Button size="small" variant="outlined" label="Remove from both" />`.
- The third block, "What the old writing cannot say": its markup line, then two cards as in 1/4 (hover and press
  live) and `<Button size="small" variant="outlined" label="Remove one" />`, which shows the exit written apart.
- Live: the three lists. Fixed: the markup.

**4/4, the scale.**

- The controls: `<Tabs variant="secondary">` with `<Tab label="1">`, `<Tab label="0.5">`, `<Tab label="0.25">`, and
  `<Button label="Replay" />`; beside them one line (`text-body-small text-on-surface-variant`): "This section sets
  its own scale; Speed in the bar does not apply here."
- 1280 px: `grid grid-cols-2 gap-8`; 375 px: one column. A column: its title (`text-title-medium`: "Durations (the
  new rule)", "Amplitude (today)"); the stage (`relative h-64 rounded-3xl bg-surface-container-low`) with a rule on
  its left edge, three ticks at 0, 60 and 120 px with their labels (`border-outline-variant`,
  `text-label-small text-on-surface-variant`), so that the distance is read against something; the card that
  rises (as in 2/4); two figures as in 2/4: "Distance" in px and "Time" in ms.
- Under both, the section's sentence again as the thing to answer, and what was answered:
  "Answered on 29 November: durations. The amplitude leaves the old writing at the end of this step."
- Under "Reduced motion": "Replay" is `disabled` and one line replaces the figures: "Reduced motion is on: both
  cards appear without travelling. Turn it off to compare."
- Live: the two cards and their figures. Fixed: the rule, the titles.

**Dark, and what must hold in both.** Nothing has a colour of its own: every surface, line and text is a theme
token, so the dark scheme is the same page. To check in both: the trace (`stroke-primary`) and its guides against
`bg-surface-container-low`; the status of the open question (`tertiary-container`); the greyed markup line, which
must stay readable (it is `on-surface-variant`, not an opacity).

**Corrections after the first build (`854e1a5b`), from its screenshots.** They replace what is written above where
they differ.

- **The width is not 1280 px.** The page keeps the site's rail and its side panel, so at a 1280 px viewport the
  column is about 830 px wide. Every "1280 px" above means that column. The grids of two columns hold; the three
  columns of 2/4 hold with `gap-4`.
- **The bar is two rows from `md` up, on one surface.** Row 1, `flex items-center justify-end gap-6`: the switch
  with its label, then the slider. Row 2: the section `Tabs`, at full width, not `scrollable` (four tabs fit in
  830 px; "HTML writing" was cut in a scrolling strip). The bar's background is `bg-surface`, the surface the
  `Tabs` component paints itself with, so the tabs are part of the bar and not a strip laid on it; the bar keeps its
  `border-b border-outline-variant`, and the tabs' own bottom line is the bar's edge (no second line under it).
  Sections take `scroll-mt-36`. At 375 px nothing changes: one row, "Reduced" and the slider, on `bg-surface`.
- **The list of 1/4 is a scrolling pane, and must look like one.** The scroll is part of the demo (the images drift
  with it), so the list is not shown whole. Instead: five cards at the start, not three; the pane is `h-80`, so the
  third card is cut through its middle on purpose; a fade over its last `h-10`
  (`pointer-events-none sticky bottom-0 bg-gradient-to-t from-surface-container-low to-transparent`, the last child
  of the pane) says there is more; and one line above the pane, beside the two buttons
  (`text-body-small text-on-surface-variant`): "Scroll the list: each image drifts."
- **The image of a card must show its drift**: a block taller than its frame with three bands
  (`bg-gradient-to-b from-tertiary-container via-primary-container to-secondary-container`), not one flat colour.
- **At 375 px the HTML and React tabs are the head of the pane**, not a strip above the column: the pane
  (`overflow-hidden rounded-3xl bg-surface`) holds the `Tabs` flush at its top, then the list, so the tabs' surface
  is the pane's. The column's title ("HTML", "React") is not repeated under them.
- **The source is closed by default and never cut.** Under the live line, `<Button variant="text" size="small"
label="Show source" />` (then "Hide source") opens the code block at its full height; the code does not wrap
  (`overflow-x-auto`, lines kept whole). A block cut in the middle of a line is not shown anywhere on the page.
- **The live line reads as a readout**: a label "Registry" (`text-label-medium text-on-surface-variant`) before
  the value, the value in `font-mono text-body-medium text-on-surface` ("scale: at rest" in
  `text-on-surface-variant`), in its row of fixed height.
- "Reduced" at 375 px is accepted; the switch keeps its full accessible name, "Reduced motion".
- **The React column is `client:only` for now**: `<Presence>` around `<Motion presence>` does not hydrate (React
  error 418, in `packages/ui-react`), which is being diagnosed apart. The page says nothing of it; the directive
  goes back to `client:load` with the fix, before gate 2/3 if it lands in time, and otherwise the step's report
  lists it.

**Rulings after section 2/4 was built (`e5b89272`), for Task 34/35's look pass.**

- **"At 40 %" is the frame nearest to 40 % of the way**, not the first one beyond it: at a low frame rate the first
  beyond fell after the spring's turn, and the figure meant nothing.
- **"Kept" is shown as measured, never clamped.** When the frames of the run were slower than 50 per second, the
  three "Kept" figures are prefixed with "≈", and one line under the grid says why
  (`text-body-small text-on-surface-variant`): "Frames were irregular in this run (31 per second): read these as
  approximate." A figure above 100 % in such a run is the measure's error, said as such, not hidden.
- **Under "Reduced motion" one line spans the three columns** (`col-span-3`, at the height of the traces), instead
  of the same line in each.
- **A row of controls that holds `Tabs` is a strip of the tabs' surface**: `rounded-2xl bg-surface px-2`, the
  `Tabs` flush in it, the button and the switch on the same strip. It applies to the controls of 2/4 and of 4/4,
  for the reason the bar took `bg-surface`: the component paints its own surface, so what carries it takes the
  same one.

**What is checked before it is shown** adds to §9.5: the bar at 375 px is one row and does not cover a section's
head when a tab scrolls to it (`scroll-mt-24` on each section); no figure and no live line changes the height of
its block; the keyboard reaches every card and every control in reading order; `grep '<button\|<input\|<select\|role="tab"'`
in the four example files finds only the HTML example's own two buttons, which are justified there.

**The split of Tasks 32/35 to 34/35 holds**, with these precisions: 32/35 builds the frame, the page's head, the
bar and the section head as one small component used four times, then 1/4; 33/35 builds 2/4 on Task 29/35's two
tweens and its declining tween (no `springStateTween`: A is the registry's own path); 34/35 builds 3/4 and 4/4 and
does the look pass over the whole page at 1280 and 375 px, light and dark, with "Reduced motion" on.

---

## 10. Order and gates

The planner sizes the tasks; this is the order the decisions impose.

| Order | What                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Depends on                            |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 1/12  | **Before any code**: the maintainer has **seen** §9.3 and §9.4 as text (two code blocks and one sentence each). Review 12 reports that this is done: the reviewer's session showed him both; he has not answered yet. The work waits for him to have seen them, **not for his answer**: both writings are cheap to reverse (the attributes are read in one module; the scale is one function). If he answers questions 1 and 2 before the demo, only the spring is left for gate 2/3, and the tasks of 12/12 that depend on those two answers may run as soon as their code exists. |                                       |
| 2/12  | The C1 spike (§4.3), its ten cases and its report. **Gate 1/3**: the verdict of §4.3. S 10/10 decides what a hold is; a fallback 2, or a failed S 1/10, goes back to the designer.                                                                                                                                                                                                                                                                                                                                                                                                  |                                       |
| 3/12  | `keyframes.ts`, `axis-base.ts`, `timing-plan.ts`, `reduced-form.ts`; `defineMotion` without a verb; the reserved names; `grow` and `dip`.                                                                                                                                                                                                                                                                                                                                                                                                                                           |                                       |
| 4/12  | The calibration of "no jump" (§7), then `claims.ts`, `player.ts`, `events.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 2, 3                                  |
| 5/12  | `trigger.ts`, `attach.ts`, `presence-state.ts` (moved out of `bind.ts`), the presence trigger.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 4                                     |
| 6/12  | The `states` entry (hover, press, the state tween) and the `drivers` entry (scroll, `scroll-progress.ts`). The two are independent of each other.                                                                                                                                                                                                                                                                                                                                                                                                                                   | 5                                     |
| 7/12  | The bridge and the legacy claims in `bind.ts` and `continuous.ts`; the trigger given both ways; the phase reader in the five files of §3.6. **And the three failing tests of §3.9 (L1 to L3), written now and left failing**: they tell early whether the three supposed defects are real. If one passes as it is, its part of §3.9 is dropped and the designer is told.                                                                                                                                                                                                            | 5, 6                                  |
| 8/12  | The scanner's attributes; `inspect` and `revert`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 6, 7                                  |
| 9/12  | React: the props and the hook. The Svelte hydration default (independent).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 6, 7                                  |
| 10/12 | Layout with a held state (§3.9): the engine's change that turns L1 to L4 green.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 7                                     |
| 11/12 | The weight (the lines of §6.2 and §6.5, `core` at 27 kB until the end of step 5/8) and the measures (§7.4, §7.5); the docs of §8's first table; the demo page. **Gate 2/3**: the maintainer's answers that are still missing.                                                                                                                                                                                                                                                                                                                                                       | 8, 9, 10                              |
| 12/12 | **The tasks that follow his answers** (called gate 3/3 elsewhere in this spec: it is a batch of tasks, each waiting for one answer). Question 2: the amplitude leaves the old path, or the inverse task (§5.3). Question 3: the state tween he chose becomes the shipped one, in `state-tween.ts` of the `states` entry, with its bytes against that entry's ceiling. Question 1: the docs of §8's second table. Then the step's report.                                                                                                                                            | 11, or the answer if it comes earlier |

- 3/12 can start while the spike runs: the reader does not depend on the mechanism, and the rule for the axis a motion
  does not name is decided (§3.1), not left to the spike.
- Tests are written with each task and run when a batch is finished, one browser file at a time (`CLAUDE.md`).
- Task reviews go to the tasks that carry logic or an interface (4, 5, 6, 7, 10); the others are covered by the final
  review.

---

## 11. Questions only the maintainer can settle

**Answered on 2026-11-29 for questions 1 and 2, and for the core's ceiling**: the maintainer answered "continue" to the message that gave the three recommendations (2026-11-29; recorded verbatim in the plan, Task 1/35 Step 2). It is taken as his approval of the three, and he can still overturn any of them at gate 2/3. So: question 1, the HTML writing is one attribute per trigger (§9.3); question 2, a scale between 0 and 1 changes durations, not amplitude (§9.4), which chooses the first of the two tasks of §5.3; the core may weigh up to 27 kB during the coexistence (§6.5). Question 3, the spring of held states, is still open and is what gate 2/3 shows him.

All three come from the model's §8; this step gives him something to look at for each. Nothing else is left open: the
rest is decided in §12.

1. **The HTML writing** (§9.3). One attribute per trigger in place of the list `data-motion="a b"`. It reverses "HTML
   `data-motion` unchanged". Recommended: yes. If no: the scanner's new reading is one module to rewrite, and the model's
   §5.5 goes back to the designer.
2. **What a scale between 0 and 1 is for** (§9.4). A faster motion (decided by delegation, recommended) or a smaller
   one. His answer chooses which of the two tasks of §5.3 runs.
3. **The spring of held states, and the engine** (§9.2). A, B or C; recommended: C. With it: `CLAUDE.md`'s sentence on
   anime.js (recommended: WAAPI plays motions, anime.js serves the SVG morph and the easings) and the removal of the
   experimental `css` provider.

---

## 12. Decisions of this spec, in one list

- **Scope**: presence, hover, press, scroll, `defineTrigger` and a manual play; HTML and React; beside the old model.
  `trace` and `spin` wait for the steps that can play them; `Attachment` gains `setPresent`.
- **The motion**: a spec without a verb, with `keyframes`, `timing`, `delay`, `reduced`; one reader that knows
  channels; the old reader untouched.
- **The registry**: nine levels; a transition is a WAAPI animation and a hold is one too (zero duration, filling,
  persisted): the registry never writes the `style` attribute, kept frames and the exit's hold included; one registry
  animation per property, above at most one that runs; a claim under a higher one is covered and creates nothing; a
  claim that starts above a state stops its transition or cancels its hold; a hand-back to something that runs, or to
  rest, leaves its end keyframe out; the state tween is one replaceable function, shipped in the `states` entry.
- **The old entry points and a motion without a verb**: `motion()` throws; the deferred ones skip it with a
  development report, whatever the order of definitions. **`readMotion`** gives frames that are never empty, or an
  `UnreadMotion`. **Reserved motion names** are their own list, checked by `defineMotion` only.
- **The axis a motion does not name** keeps its computed value, read when the claim's first animation is created
  (at its arrival, for a claim that started covered); it is never set to 0.
- **C1**: a property is animated whole while one claim holds it, and split per axis, through four registered custom
  properties, when two claims need its two axes. A spike of ten cases in three engines comes first; two fallbacks are
  written (`composite: 'add'`, then no split, which reopens the model). **The split itself is built at step 4/8**, with
  `timingBy`; until then a second claim on the other axis is covered at the level of the property.
- **Attachments**: several per element, one per caller, a trigger name held once per element; `update` takes the whole
  description and a missing key detaches; data options are compared by content, elements by identity, and a function
  option is read when it is used and never causes a re-attach.
- **C3**: a legacy binding holds an external claim on whole properties, at the level of its new equivalent; the core
  keeps the claim from the start of the play and the registry takes it when the engine lands; it keeps `restingFields` until the end of step 5/8, and what it leaves
  inline is the element's own style, which the registry does not record; a new entry reads only `keyframes`, `timing` and `reduced` from a spec with a verb; the
  amplitude leaves the old path in the last task of step 3/8, after the maintainer's answer.
- **C4**: the weight is an alert, never a constraint: every entry is measured, the committed report is the alert, a
  change is explained, and nothing is designed for a figure (§6.6). What turns a motion into animations (the
  registry, the player, the bindings of `attach`, the presence trigger) is a lazy entry, `engine`, loaded at the
  first attach and importable statically, while the old model exists; it is loaded with the main entry from the end
  of step 5/8. `states`, `drivers` and `attributes` are entries loaded on use; `core-new` is a measure. Until step
  5/8 an attachment made before the engine lands binds without an entry.
- **The mark**: `data-motion-phase` is written by both presences, and read with the old mark through one reader,
  `presencePhaseOf`; the old values of `data-motion-presence`
  become reserved motion names, since the attribute is now the author's.
- **Layout**: the engine compares layout boxes when a visual box differs, settles the registry's transitions before it
  plans a flight, and is asked to retarget when a state changes during one.
- **Reduced motion**: `fade` for presence, `end` for hover and press, `none` for scroll; events in the same task.
- **The first frame**: an entry's animation is created in the task that attaches; content painted before it was
  attached has no entry; Svelte gets that default now, from a signal of the document (`insertedByScript`), since Svelte has no public one.
- **Docs**: facts with the code (API, glossary, weight, README, manifest); the pages that teach the writing after the
  maintainer has seen it; nothing on the home before step 5/8.
- **The demo**: one fixture page, four sections: the slice, the spring (three candidates, C recommended), the HTML
  writing, the scale at 0.5 under each rule.
- **Tests**: "no jump" is one helper, calibrated on healthy transitions before any test uses it; no test depends on
  real time to interrupt a transition.

---

## 13. What revision 2 changed (review 12)

| Point  | Change                                                                                                                                                                                                                     |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1     | The axis a motion does not name keeps its computed value (§3.1, `readAxisBase`); cases U2 and A7; §4.2's accepted cost rewritten.                                                                                          |
| B2     | A hold as an inline value is conditional on a tenth spike case, S 10/10, with its two fallbacks (§3.4, §4.3); case A8.                                                                                                     |
| I1     | A claim that starts above a state in transition stops it; an exit cancels a manual play under it; the filling hold covers a legacy animation as well as a driver (§3.4); cases I4 and I5.                                  |
| I2     | `update` takes the whole description and a missing key detaches; several attachments per element, a trigger name held once (§3.3); cases O6 and O7.                                                                        |
| I3     | Options compared by content, elements by identity, functions never (a latest slot) (§3.3); case O8.                                                                                                                        |
| I4     | The budget says what its estimate says: near 26.2 kB, a planned ceiling of 27 kB until the end of step 5/8, the home's figure rising until then; one lever above it, then the designer (§6.2, §6.3, §8).                   |
| I5     | The spike stays; `channel-split.ts` moves to step 4/8 with `timingBy`, as a lazy module; covering is per property until then; candidate C ships in the `states` entry (§1.2, §2, §3.4, §4.2, §6, §7 cases C1 and C2, §10). |
| I6     | "No jump" is a helper calibrated on healthy transitions, with a reference comparison as its other form; "about 40 %" never depends on real time (§7).                                                                      |
| I7     | Six deviations from the model listed in §1.2.                                                                                                                                                                              |
| M1     | 1/12 waits for the maintainer to have seen the two writings, not for his answer; an early answer frees the tasks of 12/12 (§10).                                                                                           |
| M2, M5 | The demo says that "Speed" above 1 slows the new writing only, and uses plain elements for the cards that carry a state (§9).                                                                                              |
| M3     | Not changed: the order of the two reactions at a legacy end is checked by X2 in the three engines.                                                                                                                         |
| M4     | Case O9: a module that fails to load, an attribute that is removed.                                                                                                                                                        |
| Order  | The three failing layout tests are written at 7/12; "gate 3/3" is said to be a batch of tasks (§10).                                                                                                                       |

After the plan's design questions (2026-11-28): the ranges by track, `'scroll'` and bare offsets only under
`track: 'container'` (§3.2, §3.3, §3.10, cases S3 and T2); the Svelte hydration default from `insertedByScript`, a
signal of the document, with O5 as a browser test (§3.7); the layout engine reaches the registry through
`claim-bridge.ts` (§3.9); "Hover and press" goes in Motions after Emphasis until the menu is regrouped (§8).

After the review of task 4/35: a state that stops under `fade` is the registry's hand-back with the plan's partition
(no new field in `ReducedPlan`; `hold` and `release` take the channels to change at once); the driver group's timing
is a seek length at this step, and `loop`'s own timing comes with `loop` at step 5/8 (§3.8).

After gate 1/3 and the review of task 5/35 (2026-11-28): every hold is a persisted filling animation, kept frames and
the exit's hold included, and the registry never writes the `style` attribute; one registry animation per property; a
claim the registry does not animate cancels no hold; S 3/10 (c) in Firefox is a pass, with its cost in the docs; S 8/10
is due before step 4/8, with a second read on the layer of a held element (§3.4, §3.8, §3.9, §4.4, §5.1, §5.2, cases A1,
A7, R1, P2, C3). The deferred old entry points skip a motion without a verb; `readMotion` returns `MotionFrames` or an
`UnreadMotion`; the reserved motion names leave the shared list (§3.1, cases U6 and U7).

After the review of task 8/35 (2026-11-28): `handle.cancel()` stops now and leaves nothing, apart from `release()`;
`ClaimSource.order` ranks app states by their place in `state`; a cancel from outside the registry cancels the claim
on that property and is not fought; what is held is the last keyframe alone, and a state claims only its properties
(§3.4, §4.4's table).

After the review of task 9/35 (2026-11-28): kept frames are data per channel and hold only what the last keyframe
names, a `null` removes one channel's; a covered play applies its `keep` as data at level 8 as at level 9; a handle
is `'cancelled'` only when nothing of its claim reached its end; an event's keyframes are completed against what is
under it; `ClaimSource.owner` and `forget(owner)` (§3.4, §4.4's table). A persisted hold reads `replaceState`
`persisted` (case A1).

After the measure of Task 10/35 and its review (2026-11-28): the core keeps 25 kB and the planned 27 kB is withdrawn;
the registry, the player and what `attach` binds are a lazy entry, `engine`; an attachment made before it lands binds
without an entry, and a static import removes the wait (§2, §3.7, §6.2 to §6.4, §7.4). In the registry: a covered
state never shown arrives with its transition; a transition that ends under an external animation is kept as the
hold; `settle` leaves events alone; one external claim per life of an animation (§3.4).

After tasks 11/35 and 12/35 (2026-11-29): the order of the events on a takeover is kept by a synchronous `onSettle`
from the registry, and a trigger dispatches its start after the registry call returns (§3.6); `ClaimSource.motion`
names the motion in development reports (§3.4); `paused` is a reserved trigger word (the model, §3.2).

After the measure of Task 12/35 (2026-11-29): the engine weighs 9.70 kB of its own and its line counted the core's
chunks; the three lazy lines of the new model measure what they add; `defineTrigger` and `readMotion` are the
engine's; `core-new` is corrected; the manifest's lists are the next lever for the core (§6.5).

After the measure of Task 13/35 (2026-11-29): the HTML reading is an entry of its own, `attributes`; the presence
trigger stays in the engine, whose cap for this step is 14 kB; a lazy line of the new model is a sum of gzipped
files, computed from `dist/` (§6.5).

After the review of task 13/35 (2026-11-29): the registry queues `onStart` and `onSettle` and drains them at the end
of its outermost call, so a handler may call it again and the order of §3.6 holds; `outcome` is removed; the fade a
reduced form adds ends on the element's own opacity and is never kept (§3.6, §3.8).

After the review of task 14/35 (2026-11-29): a change of the presence's motion keeps the presence and plays no entry;
the phase is written after the focus has moved; a backwards exit takes no delay; `present` and `enterOnAttach` are
on `PresenceRuntime`, not on `TriggerRuntime` (§3.5).

After the stop of Task 16/35 (2026-11-29): a built-in trigger is a trigger of its contract, bound by the engine's one
binder, which gains the level by name and the reduced path; candidate A is the registry's own path and no tween
ships; the registry calls an installed tween, whose request gains `delay`; `press` takes a `keyboard` option; a new
Task 15b/35 holds the engine's changes (§2, §3.2, §3.4, §4.4).

After Task 18/35's three points (2026-11-29): a driver may give the range of its timeline (`DriverTrigger.range`, the
fourth parameter of `drive`); a reserved `view` kind refuses `scroll`; `scroll-progress.ts` is the document's measure
alone (§3.2, §4.4).

After the measure of Task 15b/35 (2026-11-29): the caps of the four lazy lines of the new model are 15.5, 2.0, 3.5
and 1.5 kB, and their sum, 22.5 kB, is the guard; an entry reaches the engine through `engineModule()` and imports
types only from its modules; `core-new`'s limit follows its measure (§6.5).

After Task 16/35's question (2026-11-29): a state set during an exit is remembered by the engine's state binder, for
every state, and evaluated again when the presence enters (§3.5).

After Task 19/35's case C1 (2026-11-29): the base of a claim is read when its first animation is created, so a claim
that starts covered reads it at its arrival (§3.1, §3.4, §4.2, §12, case C1).

After the review of group 4 (2026-11-29): a state remembered during an exit claims when the phase is no longer
`exit`, whoever wrote it; its binder watches the mark, and nothing is added to the core (§3.5).

After the stop of Task 20/35 (2026-11-29): `CLAIM_LEVELS` is a module of the core; a new attachment records the kinds
it takes synchronously, and `bind.ts` refuses the legacy binding of a taken kind; `continuous.ts` claims through the
bridge; the caps are 16.25 (engine), 1.95, 3.0 and 1.3 kB, their sum unchanged (§5.1, §6.5).

After the measure of Task 20/35 (2026-11-29): the core was at 25.50 kB; the legacy side of the bridge is the engine's,
reached by `engineModule()?.claimLegacy`, and `claim-levels.ts` is not created; the engine's cap is 16.95 kB and the
sum 23.2 kB; the refusal of a legacy binding is by verb; a hold above a restarting legacy loop is a known limit
(§3.9, §5.1, §6.5).

After the review of task 20/35 (2026-11-29): a legacy end records no kept frame, the element's style being its only
source; the bridge is one function over `claimsOf(element).external`; a refused attachment takes no kind and a
destroyed legacy binding is not restored; `continuous` is at 8.2 kB; room is made in the core before Tasks 21/35,
22/35 and 26/35, with `inserted.ts` as an entry of its own (§3.4, §5.1, §5.2, §6.5, case X5).

After the check for Task 21/35 (2026-11-29): the legacy presence does not write `data-motion-phase`; the readers go
through `presencePhaseOf`; L1 to L3 fail as §3.9 supposed (§3.6, §4.4, case P7).

After the stop of Task 23/35 (2026-11-29): the engine exports `attachmentsOf`, and `ClaimView` carries its `owner`;
`inspect` and `revert` use them, `revert` detaches, and `Attachment` gains nothing (§3.3, §3.4, §4.4).

After the review of group 5 (2026-11-29), wording only: the places that still described a legacy kept frame, the
bridge as a core module, `registerSettler` and the removed exports are brought in line with §5.1 and §5.2;
`LEVEL_OF_VERB` and `ClaimingVerb` are exported.

After Task 24/35 (2026-11-29): in React, the events of a component are on its wrapper; the object form of `useMotion`
passes the legacy options on; `play(source)` attaches an element that had no trigger, so it always returns a handle
(§3.11).

After `b3875a3b` (2026-11-29): `attachmentsOf` is the facade's and stays in the main entry; the engine's view is
`attachedViewsOf`; `revert` detaches through the facade's list (§3.3).

After the review of task 24/35 (2026-11-29): a presence added by an `update` plays no entry; in React the attachment
lives as long as the element, apart from the legacy binding (§3.7, §3.11).

After Task 24/35's fix round (2026-11-29): React's `step` prop is `sequenceStep` (§3.11); Task 26/35 builds
`inserted.ts` as its own entry, as §6.5 says (§4.4).

After Task 26/35 (2026-11-29): an element not connected at its attach counts as inserted by script; the `inserted`
line's cap is 0.45 kB; the core, 2 bytes above 25 kB, gets the manifest lever before Task 22/35 (§3.7, §6.5).

After the diagnosis of Task 27/35 (2026-11-29): `retarget(element, change?)` runs the registry's change inside the
replanning; during a flight the travel of a state is the flight's, and L2 to L4 are compared with a retargeted twin;
`settle` creates the hold in its call; a replanned flight starts at the time its position was read (§3.9).

After Task 27/35's fix round (2026-11-29): a flight that starts during a state's transition starts at rest velocity;
carrying that velocity is decided with question 3; L3b and L4d are compared by windows (§3.9).

After the review of tasks 26/35 and 27/35 (2026-11-29): every at-once change on a flying element goes through
`retarget`; a child carried by a flying parent is out of the step; records pending when the document stops loading
are page content; an element in a shadow tree counts as inserted (§3.7, §3.9).

After the maintainer's answer (2026-11-29): questions 1 and 2 are answered as recommended; the `core` line is 27 kB
until the end of step 5/8, then 25 kB (§6.3, §6.5, §11).

After the stop of Task 22/35 (2026-11-29): the scanner observes exact names (four constants, then the options from
the `attributes` entry, then the defined triggers from the engine through `whenEngine` and `onTriggerDefined`); a
defined trigger declares its options; the `attributes` cap is 1.3 kB; the reader is `html-attributes.ts` (§3.10,
§6.5).

After Task 22/35 as implemented (2026-11-29): five start names; `definedTriggers()` on `EngineApi`; the caps are
16.80 (engine), 1.95, 3.0 and 1.45 kB, their sum unchanged; F1 no longer reads the first painted frame (§3.10, §6.5,
§7.2).

After the review of task 22/35 (2026-11-29): in HTML the kind is recorded when the attribute is seen, before the
legacy list is bound, so a legacy presence never overwrites the author's `data-motion-presence`; one list of the
built-in names; the scanner's and the reader's constants are exported (§3.10, §5.1).

After Task 25/35 (2026-11-29): O8 and X4 count one animation per timing group; `binding(trigger)` is undefined
until the trigger is bound (§3.3, §7.2).

After the design of the demo page (2026-11-29): §9.6 gives its structure, its controls, its copy and its two
viewports; a state tween may decline by returning `undefined` (§3.4, §9.2, §9.6).

After Task 29/35 (2026-11-29): a handle keeps its time at `cancel()`, which a tween that interrupts reads; C samples
in real time; `stepSpring` is exported from the gesture entry; the fixture's tests are the doc app's (§3.4, §9.2).

After Task 29/35's figures (2026-11-29): a candidate's kept velocity is compared with the same spring continued
analytically, through the same 60 Hz read; C keeps 0.98 of it, B about 0.8, A none (§9.2, §9.6).

After the first build of the demo (2026-11-29): the bar is two rows on one surface; the list of 1/4 is shown as a
scrolling pane; the source opens on demand and is never cut (§9.6).

After the maintainer's decision on weight (2026-11-29): the weight is an alert, `size-limit` measures and fails
nothing, the ceilings, caps and sums are retired; the legacy claims are kept in the core and adopted by the registry
when the engine lands; `inspect` lists the attachments the engine has not bound; the legacy presence writes
`data-motion-phase`; the engine is lazy until the end of step 5/8 and loaded with the main entry after it; the report
compares the weights with other libraries (§3.3, §3.6, §5.1, §6.6, §7.4).

After gate 2/3 and the review of `52afc4d0` (2026-11-29): C is vector-valued (`translate`, `scale`, `rotate`,
`opacity`); one sampler, `spring-samples.ts`, for the tween and the flight, 60 per real second up to a scale of 8; a
live end is an offset composed by addition; `settle` gives the flight its velocity; `setStateTween(null)` opts out;
the tween's helpers are exported from `@udixio/motion/states` (§3.4, §3.9, §4.4, §9.2).
