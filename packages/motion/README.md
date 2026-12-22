# @udixio/motion

The animation runtime of the Udixio UI components. It is framework-agnostic: it has no React or other UI framework dependency or peer dependency.

A motion is a named, validated description of keyframes and a timing. A trigger says when it plays: an element that is shown or hidden (`presence`), a value that changes (`change`), an element that enters the view (`inView`), the scroll or the pointer that drives it (`scroll`, `pointer`), a pointer, a press or a keyboard focus that holds it (`hover`, `press`, `focus`), a loop (`loop`), and the box of the element moving (`layout`). `attach(element, triggers)` binds the triggers of one element. The plays go through the Web Animations API; anime.js, a dependency installed with the package, is imported only for the SVG morph and the easings it provides.

The package is under construction: [Current limits](#current-limits) lists what is not done yet. The root entry exports the runtime API. Each feature a page may not use (layout, values, sequences, gestures, text, SVG, scopes, the reduced-motion policy, the active state of an autoplay) has a subpath entry that the root entry does not bundle. Every entry, with its public exports, the presets, the triggers and the tokens is listed in the manifest: `motionManifest` from `@udixio/motion/manifest`, also published as `@udixio/motion/motion-manifest.json`. The manifest and its validator are experimental.

## Writing a motion

A motion is defined once, by name, and then attached to an element by one of its triggers. It has no verb: the trigger that plays it says when it plays.

### Define

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('card-enter', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: 'spring.default.spatial',
});
```

- The name is kebab-case; reserved names are rejected.
- `x` and `y` take a number, in px, or a number and a unit, such as `-50%` or `2rem`: a `calc()` or a `var()` is refused.
- Keyframe fields: `opacity`, `x`, `y`, `scale`, `scaleX`, `scaleY`, `rotate`. `scale` scales both axes; `scaleX` and `scaleY` scale one axis each (1 by default). A frame cannot name `scale` with `scaleX` or `scaleY`: the validator throws a `conflict` error for it. `draw` and `along` are for shapes and paths, see [SVG](#svg).
- `timing` is optional: a spring token such as `spring.fast.spatial`, or a curve such as `{ duration: 'duration.medium2', easing: 'easing.standard' }`. It applies to every field. See [Timing](#timing).
- The other keys of a complete spec (`timingBy`, `delay`, `iterations`, `alternate`, `reduced` and the rest) are listed in [A motion, complete](#a-motion-complete).
- Definitions are shared page-wide. An identical redefinition returns the existing definition; a different spec throws.

### Timing

Every API names its timing `timing`, and every `timing` follows one grammar:

```ts
type Timing =
  | SpringRef
  | { duration: DurationToken | number; easing: EasingToken | string };
```

| Form          | Written                                                       | Notes                                                                                 |
| ------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Spring        | `'spring.default.spatial'`                                    | A spring token: `spring.{fast,default,slow}.{spatial,effects}`. The recommended path. |
| Curve, tokens | `{ duration: 'duration.medium2', easing: 'easing.standard' }` | Duration and easing tokens. The recommended path for a curve.                         |
| Curve, free   | `{ duration: 450, easing: 'cubic-bezier(0.3, 0, 0, 1)' }`     | Milliseconds above 0, and any CSS easing function; each part may be a token or free.  |
| None          | `'none'`                                                      | A value written at once, with no smoothing: values only.                              |

Each API takes the forms its nature allows, not the forms of its family:

- A scroll or a pointer takes no timing: it follows the scroll or the pointer.
- A loop takes a curve only: it repeats a fixed cycle.
- What follows a moving target and keeps its velocity takes a spring only: `createSpring`, a gesture's release,
  and a value that follows a pointer or a scroll (which also takes `'none'`).
- Everything else takes both: the presence, change and inView motions, the layout flight, `animateStyle`, `morph`, and the steps of a
  sequence.

A form an API does not take is refused by the validator (`unsupported`) in every build. `--udx-motion-scale` multiplies a
duration in milliseconds as it multiplies a token's. The CSS easing is not parsed: the browser judges it when the motion plays, and an
easing it refuses plays no motion (the element takes its end state, a loop stays at rest), with an error in development. `motion-manifest.json` states the same
grammar under `timing`, and the forms of each API under `timing.accepts`; `timingIssues(timing, forms)` from
`@udixio/motion/manifest` checks a timing against them.

### Presets

Importing the entry defines ten presets. A preset is a motion like any other: it is named wherever a motion is, and the column "written for" says under which trigger its keyframes make sense.

```ts
import '@udixio/motion/presets';
```

| Preset     | Keyframes                          | Written for                                                                     |
| ---------- | ---------------------------------- | ------------------------------------------------------------------------------- |
| `fade`     | opacity 0 to 1                     | an event: `presence`, `inView`                                                  |
| `rise`     | opacity 0 to 1, and y 24 to 0      | an event: `presence`, `inView`; a group of items is a `stagger` of the elements |
| `grow`     | opacity 0 to 1, and scale 0.8 to 1 | an event: `presence`, `inView`                                                  |
| `trace`    | draw 0 to 1, on an SVG shape       | an event (`presence`, `inView`) or the `scroll` driver                          |
| `dip`      | scale 0.96, one keyframe           | a state: `press`, `hover`, an app state                                         |
| `shake`    | x moves -6, 6, -4, 4 and back to 0 | an event: `change`, a manual play                                               |
| `parallax` | y 48 to -48                        | the `scroll` driver, with the range `cover`                                     |
| `spin`     | rotate 0 to 360                    | the `loop`                                                                      |
| `breathe`  | scale 1, 1.04, 1                   | the `loop`                                                                      |
| `blink`    | opacity 1, 0.4, 1                  | the `loop`                                                                      |

Their values are provisional. `dip` is the one frame a press holds: under a state, the element goes to its last keyframe and holds it while the press lasts. A group of elements that enter together is `rise` with the element's own `stagger` (see [Target](#target)).

### Names

The names of the presets autocomplete, and so do the names you define. `MotionRegistry` lists them, and `MotionName`
is a registered name or any string, so a name that is not registered still works. Add your own names with declaration
merging, in a `.d.ts` file of your project:

```ts
declare module '@udixio/motion' {
  interface MotionRegistry {
    'card-enter': true;
  }
}
```

### A motion, complete

Beyond `keyframes`, `timing` and `reduced`, a definition takes the keys of the complete spec. Each one is checked in every
build by the same validator. A definition that breaks one throws, `Invalid motion spec "<name>": <issues>`; an inline spec that
breaks one is unread: it plays nothing, in every build, and development reports it once per element.

- `timingBy` gives a timing to some keys of the keyframes. `translate` names `x` and `y`, `scale` names `scaleX` and
  `scaleY`, and when `scale` and `scaleX` are both given the narrower one wins. A key that no keyframe writes is refused, and
  two keys that name the same channels are refused, on each of them.
- `iterations` is a whole number above 0 (`Infinity` only for a loop), and `alternate` is a boolean. A play ends on a keyframe,
  never between two: the play ends on the last keyframe, or on the first when `alternate` makes the last iteration run
  backwards.
- `offset` on a keyframe must not be lower than the one before it; two equal offsets are a cut.
- `easing` on a keyframe applies to the interval that follows it. It needs a curve `timing`, and every `timingBy` entry must be a
  curve too. An `easing.*` token gives its CSS value; anything else is read as a CSS easing.
- `delay` says when the entry starts. An exit does not wait for it: an exit written apart keeps its own `delay`.
- A free spring is a timing given as `{ stiffness, dampingRatio }`. It plays as a sampled `linear()` easing, and it is accepted when
  it settles within 5 s, with a damping ratio of at least 0.2 and a stiffness of at most 100 000. `cssTiming`, called by
  name, throws a `RangeError` outside these bounds.

## Triggers

`attach(element, triggers, options?)` binds the triggers of one element and returns an `Attachment`. A trigger takes a motion (a name, a reference or an inline spec), or an object `{ motion, …options }`. The target of the element (its `stagger`, its `split` and its `shared` key) and the values that change apart from the triggers (`present` and `state`) are given in the same object:

```ts
import { attach, getBinding } from '@udixio/motion';
import '@udixio/motion/presets';

const card = attach(element, {
  presence: 'rise',
  hover: { motion: 'dip', hold: true },
  inView: { motion: 'fade', once: false },
  stagger: 'normal',
});

card.update({ present: false }); // a change: the entry or the exit plays
getBinding(element, 'hover')?.active; // whether the hover is held
card.detach(); // ends every trigger, and leaves nothing on the element
```

| Trigger    | Contract         | Plays or holds when                                                                                                 | Options                                                                | Reduced form |
| ---------- | ---------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------ |
| `presence` | event, two slots | `enter`: the element is attached, or `present` turns true. `exit`: `present` turns false, or the element is removed | `enter`, `exit`, `enterOnAttach`, `restoreFocus`, `flow`               | `fade`       |
| `change`   | event            | the value `watch` changes                                                                                           | `watch`, `interrupt`, `atEnd`                                          | `none`       |
| `inView`   | event            | the element enters the view; before that it waits in the motion's first keyframe                                    | `once`, `root`, `margin`, `amount`, `axis`, `playWhenVisible`, `atEnd` | `end`        |
| `hover`    | state            | a pointer that can hover is over the element                                                                        | `hold`                                                                 | `end`        |
| `focus`    | state            | the element matches `:focus-visible`                                                                                | `hold`, `within`                                                       | `end`        |
| `press`    | state            | a primary pointer is down on the element, or Enter or Space is down while it has focus                              | `hold`                                                                 | `end`        |
| app states | state            | the app lists the name in `state`                                                                                   | a motion for each name, in `states`                                    | `end`        |
| `scroll`   | driver           | always: the progress of the element through the view, or the scroll of a container                                  | `track`, `container`, `range`, `axis`                                  | `none`       |
| `pointer`  | driver           | always: the place of the pointer over an area, on one axis                                                          | `area`, `axis`                                                         | `none`       |
| `loop`     | driver (time)    | always, while it is in view, the tab is shown and it is not paused                                                  | `paused`                                                               | `none`       |
| `layout`   | apart            | the element's box changes, or `watch` changes                                                                       | `timing`, `watch`, `interrupt`                                         | `none`       |
| manual     | event            | `attachment.play(motion)`, or a replay of a trigger that replays                                                    | `atEnd`                                                                | `end`        |

The three contracts say what a trigger does with its motion:

- **Event.** It plays the motion once, from its first keyframe, or from the values the element shows when it interrupts another play.
- **State.** When it becomes active, it animates from the current values to the motion's last keyframe and holds it. When it stops, it animates back to what is under it: a lower state, a kept frame, or rest, with the same timing.
- **Driver.** It holds the motion at the progress it is given: no delay, and no handle to play. `loop` is the one driver that reads the timing of its motion: the duration is the period, and the easing shapes each iteration.

`defineTrigger(name, trigger)` adds a trigger with one of these contracts. A defined name is usable in `attach`, in the Svelte attachment, and as `data-motion-<name>` in HTML. Its name may not start with a built-in trigger name followed by `-`, nor be a word the package writes after `data-motion-` or a CSS variable of the package.

### Presence

`presence: 'rise'` enters with `rise` and exits with it backwards: the keyframes in reverse order, an `offset` read as `1 - offset`, and the `timingBy`, `iterations` and `alternate` kept. The `delay` is not kept: an exit has another cause than the entry, and the element is `inert` from the instant it starts. Its timing is the motion's timing when it has one, else the effects springs.

- `{ enter, exit }` gives each its motion. The exit is written apart, and plays from rest to gone.
- `{ exit }` alone is an element with no entry. `{ enter, exit: 'none' }` leaves at once.
- `enterOnAttach: false` asks for no entry when an element that is present is attached: the content the page painted before it. It is `true` by default; an update that adds the presence plays no entry.
- `restoreFocus` names where focus goes when the exit starts with focus inside the element; see [Presence state](#presence-state).
- `flow` sets what the neighbours of the element do when its exit starts. `keep`, the default, leaves the element in the flow until its exit has ended. `release` takes it out of the flow as the exit starts, so that its neighbours close the gap while it fades, and puts it back once it is shown again. The parent must be positioned (`position: relative`): the element keeps its place against it. Under reduced motion the element stays in the flow.

```tsx
import { Motion, Presence } from '@udixio/ui-react';

<Presence>
  {open && (
    <Motion key="note" presence={{ enter: 'rise', exit: 'fade' }} hover="dip">
      Note
    </Motion>
  )}
</Presence>;
```

### Change

`change: { motion, watch }` plays the motion each time the value of `watch` changes, and not for the first value. A change is one by `Object.is`: an object or an array plays each time it is a new one. `interrupt` is `restart` (the default), which begins again from the first frame, or `carry`, which goes on from where the play is.

To move an element somewhere **and leave it there**, use an app state, not `change`: an event gives the channel back when it ends. `atEnd: 'keep'` holds the last frame on the element.

To replay a change from a control, call the attachment: `card.play({ trigger: 'change' })` plays its motion again, now.

### In view

`inView` plays its motion when the element enters the view. Before that the element waits in the motion's first keyframe, so it is not seen half-way through its entry. The preset `rise` fades in while rising 24 px:

```html
<div data-motion-in-view="rise">…</div>
```

- `once` (default `true`) plays the first entry only. `once: false` puts the element back in its first keyframe when it leaves the view, and plays it again at each entry.
- `playWhenVisible` (default `true`): content in view when it is attached plays too. `false` keeps it at rest where it is, for content above the fold that must stay still.
- `root` is the element the view is read in (the viewport by default), `margin` the margin around it as `IntersectionObserver` takes it, `amount` the part of the element that must be in view (from 0 to 1), and `axis` the axis the view is read along (`block` by default). An element counts as in view as soon as any part of it is in the top 90 % of the viewport.

### Hover, focus and press

`hover` is held while a pointer that can hover is over the element; a touch does not count, as the browser's hover does not. `focus` is held while the element matches `:focus-visible`, and `focus: { motion, within: true }` holds it while focus is anywhere inside. `press` is held while a primary pointer is down on the element, or Enter or Space is down while it has focus.

A held state is played by a spring, and an interrupted hover or press keeps its velocity on `translate` and `scale`, and on `rotate` and `opacity` when the state arrives. `hold: false` turns a state into its event form: the motion plays once for each start of the state, and nothing plays when it stops. Such a motion ends where it starts, as `shake` does.

### App states

`states` maps a name to a motion, and `state`, a live value of the attachment, lists the names that are active: a name, or a list of names whose `false`, `null` and `undefined` items are skipped. `state: null` is none. Three names (`closed`, `open`, `loading`) are three states. A computed frame is an inline spec, such as `{ keyframes: { x: index * 100 } }`, which is not retained.

### Scroll

`scroll` plays the progress of the element through the view, and `track: 'container'` the scroll progress of a container (an element, by default the nearest scroller, else the document). `range` is one of the view names (`cover`, `contain`, `entry`, `exit`, `entry-crossing`, `exit-crossing`) or a pair of offsets, such as `['entry 0%', 'cover 50%']`. A container takes `'scroll'` or a pair of offsets along the scroll. Where the browser has view and scroll timelines, the animation runs on them; elsewhere the progress is measured in JavaScript.

Before the first move of a pointer, the element keeps its own style and has no animation: a driver with no timeline, such as `pointer`, drives nothing until its trigger sets a first progress. A measured scroll sets its progress when it attaches, so it shows its frame from the start.

### Pointer

`pointer` drives its motion with the place of the pointer over an area: the element by default, another element, or `'window'`. `axis` is `x` (the default) or `y`. The pointer is read over its area only.

### Loop

A loop plays its motion forever, from the moment it is bound. It takes its motion alone, `loop: 'spin'`, or the object form `{ motion, paused }`. It rests while its element is out of view or its tab is hidden, and plays again once it is in view with the tab shown. An element that an ancestor clips with `overflow: hidden` is in view while that ancestor is.

WCAG 2.2.2 asks that moving, blinking or scrolling content which starts by itself, lasts more than five seconds and runs beside other content can be paused, stopped or hidden. A loop that moves that way needs a way for the visitor to stop it, from a control that the page already has. A spinner, a progress bar, or a motion that ends within five seconds needs none of it.

- `paused` is a live option: `looping={{ motion, paused }}` in React, `[udxLoop]="{ motion, paused }"` in Angular, `motion({ loop: { motion, paused } })` in Svelte, and `data-motion-loop-paused` in HTML. The loop holds while `paused` is `true`, and plays again when it is `false`.
- From script, `getBinding(element, 'loop')?.handle` has `pause()`, which holds the loop where it is, and `play()`, which runs it again. The handle and `paused` set one state: a call of the handle holds or plays the loop until `paused` changes, and that change then applies. The binding is `undefined` until the engine has bound the loop, and the handle is `null` for a loop with no motion. A handle kept across a rebind is stale and does nothing: read the binding again.

Under reduced motion, or with `--udx-motion: none`, a loop does not play: the element keeps its stylesheet state. `--udx-motion-scale` scales its duration, never the distances of its keyframes, and 0 stops it. Its `timing` is a curve only, `{ duration, easing }`, not a spring; without it the loop runs for one second, linearly. In development, a loop that varies its opacity more than three times a second is reported once in the console: WCAG 2.3.1 (Three Flashes) forbids content that flashes more than three times a second.

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('tilt', {
  keyframes: [{ rotate: -4 }, { rotate: 4 }],
  timing: { duration: 1200, easing: 'easing.standard' },
});
```

### Layout

A layout trigger has no motion. The element moves from where it was to its new place and size when the layout around it changes, and nothing is left inline at the end:

```html
<div data-motion-layout>…</div>
```

`layout: true`, or `layout: { timing, watch, interrupt }`, where `watch` is a value whose change makes the engine compare the box again, and `timing` is the spring of the flight. The layout engine is not in the main entry: it is asked for as soon as the first element with a layout trigger is attached, in that call. A change made while it downloads is shown with no flight; a page that cannot accept that calls `await loadLayoutEngine()` (from `@udixio/motion/loaders`) when it loads. If the engine does not load, a flight is not followed, and in development a warning says so once per page; the next bind tries again once two seconds have passed since the failure.

Under reduced motion, or with `--udx-motion: none`, the new layout applies at once. A move caused by something outside the scope of the layout is not animated.

### Target

The options of "on what" are the element's, not a trigger's and not the motion's:

| Option    | Meaning                                                 | Values                                                                                                                                       |
| --------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `stagger` | The element is an item of a group that starts together. | A step, `tight` (20 ms), `normal` (50 ms) or `loose` (100 ms), or `{ step, origin }`. `origin` is `first` (the default), `last` or `center`. |
| `split`   | The plays of the element go to each piece of its text.  | `chars`, `words` or `lines`                                                                                                                  |
| `shared`  | The key of a linked pair, for the layout.               | A kebab-case key                                                                                                                             |

- The elements that carry a `stagger`, whose **same trigger** starts **in the same task**, in the **same scope**, enter and exit apart. Each one is delayed by its visual rank in the group times its own step, and the delay is capped at 400 ms. Entries and exits stagger separately, and reduced motion drops the delays. `--udx-motion-scale` multiplies the step and the cap, as it multiplies a duration.
- The plays that a stagger delays are those of `presence` and `inView`. States, drivers, `change` and manual plays are never delayed by it.
- `split` applies to the event triggers (`presence`, `inView`, `change`, manual plays): their pieces stagger at `tight` by default, and the element's `stagger` replaces that step. A state or a driver on a split element plays on the element whole.

```html
<ul>
  <li
    data-motion-presence="rise"
    data-motion-layout
    data-motion-stagger="normal"
  >
    One
  </li>
  <li
    data-motion-presence="rise"
    data-motion-layout
    data-motion-stagger="normal"
  >
    Two
  </li>
</ul>
```

### Lists

A list item names its presence, so that it enters and leaves, and its layout, so that it follows its neighbours:

```tsx
<Presence>
  {items.map((item) => (
    <Motion key={item.id} as="li" presence="rise" layout stagger="normal">
      {item.text}
    </Motion>
  ))}
</Presence>
```

### Shared element

Two elements that carry the same `shared` key are one thing for the eye. When one of them appears while the other is gone, it starts from the other's last position and size and travels to its own place. A thumbnail that opens into a detail card is the typical case:

```html
<button type="button" data-motion-layout data-motion-shared="shot-1">1</button>
<div data-motion-layout data-motion-shared="shot-1" hidden>Detail of 1</div>
```

```ts
// Open the detail in place of the thumbnail: both changes in the same task
thumbnail.hidden = true;
detail.hidden = false;
```

Rules:

- One live element holds a key at a time. An element holds its key while it is displayed. When two elements with the same key are displayed, the second does not morph, and in development an error is reported.
- The last box of a holder is kept for 600 ms after the holder is hidden, removed or released (its binding destroyed). An element that arrives after that starts at its own place. While it is kept, the box follows the element the holder sat in: when the page scrolls, or a sticky or scrolled ancestor moves, the box moves with it.
- During the morph the content of the element is scaled with it, and its rounded corners stay round.
- The morph is a layout flight, so the layout engine is asked for as soon as the first element with a layout trigger is attached (see [Layout](#layout)).

Limits: the two elements do not cross-fade; the arriving element moves and scales from the other's box. The morph does not use the View Transitions API. An element that is bound more than 600 ms after the other holder went away, for example an island that hydrates late, does not morph.

### The attributes of the triggers

The markup gives each trigger an attribute: `data-motion-<trigger>` holds the motion, and `data-motion-<trigger>-<option>` gives an option. A flag is `true` when it is given bare. An option that cannot be read is reported in development, and its default applies. The scanner of `connectMotion()` attaches, updates or detaches each element as its attributes change; the rule for app states is that an element writes them with `data-motion-state`, even when it is empty, and its `data-motion-state-<name>` attributes name their motions.

| Attribute                                              | Gives                                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `data-motion-presence`                                 | the motion of the entry, played when the element is shown, and the exit when it is hidden                                      |
| `data-motion-presence-exit`                            | the motion of the exit, or `none`                                                                                              |
| `data-motion-presence-enter-on-attach`                 | `true` or `false`: whether attaching a present element plays its entry (`true` by default)                                     |
| `data-motion-presence-flow`                            | `keep` or `release`: what the neighbours of the element do when its exit starts (`keep` by default; see [Presence](#presence)) |
| `data-motion-restore-focus`                            | a selector: where focus goes when the element exits with focus inside it                                                       |
| `data-motion-hover`                                    | the motion held while the pointer is over the element                                                                          |
| `data-motion-hover-hold`                               | `true` or `false`: `false` plays the motion once for each hover, and holds nothing                                             |
| `data-motion-press`                                    | the motion held while the element is pressed                                                                                   |
| `data-motion-press-hold`                               | `true` or `false`, as for `data-motion-hover-hold`                                                                             |
| `data-motion-focus`                                    | the motion held while the element has keyboard focus                                                                           |
| `data-motion-focus-within`                             | bare or `true`: focus inside the element counts, not only focus on the element                                                 |
| `data-motion-focus-hold`                               | `true` or `false`, as for `data-motion-hover-hold`                                                                             |
| `data-motion-scroll`                                   | the motion driven by the scroll over the element                                                                               |
| `data-motion-scroll-range`                             | a view range by name (`cover`, `contain`, `entry`, `exit`), or two offsets: `entry 0%, cover 50%`                              |
| `data-motion-scroll-axis`                              | `block` or `inline`: the axis the scroll runs along                                                                            |
| `data-motion-scroll-track`                             | `element` or `container`: whether the progress reads the element's view or its container's scroll                              |
| `data-motion-scroll-container`                         | a selector: the scroller the progress reads                                                                                    |
| `data-motion-change`                                   | the motion played each time the value of `data-motion-change-watch` changes                                                    |
| `data-motion-change-watch`                             | the value watched: a change plays it, and updates the trigger without attaching it again                                       |
| `data-motion-change-interrupt`                         | `restart` or `carry`: how a play that starts during another goes on                                                            |
| `data-motion-change-at-end`                            | `release` or `keep`: what the play leaves when it ends                                                                         |
| `data-motion-in-view`                                  | the motion played when the element enters the view                                                                             |
| `data-motion-in-view-once`                             | `true` or `false`: `false` plays at each entry, not only the first                                                             |
| `data-motion-in-view-root`                             | a selector: the element the view is read in, the viewport by default                                                           |
| `data-motion-in-view-margin`                           | the margin around the root, as `IntersectionObserver` takes it, for example `-20%`                                             |
| `data-motion-in-view-amount`                           | a number from 0 to 1: the part of the element that must be in view; out of range, it is clamped to the nearer end              |
| `data-motion-in-view-axis`                             | `block` or `inline`: the axis the view is read along                                                                           |
| `data-motion-in-view-play-when-visible`                | bare or `true`: in view when attached, it plays too; `false`: it rests; with `once` false it plays on each entry               |
| `data-motion-in-view-at-end`                           | `release` or `keep`, as for `data-motion-change-at-end`                                                                        |
| `data-motion-pointer`                                  | the motion driven by the place of the pointer over the area                                                                    |
| `data-motion-pointer-area`                             | a selector, or the word `window`: the area the pointer moves over, the element by default                                      |
| `data-motion-pointer-axis`                             | `x` or `y`: the axis the place of the pointer is read along                                                                    |
| `data-motion-loop`                                     | the motion that repeats while the loop runs, alone or with `data-motion-loop-paused`                                           |
| `data-motion-loop-paused`                              | `true` or `false`: a live flag that holds the loop while it is `true`                                                          |
| `data-motion-layout`                                   | bare or `true`: the flight of the element when its box moves                                                                   |
| `data-motion-layout-watch`                             | a value whose change re-plans the flight: a live option                                                                        |
| `data-motion-layout-timing`                            | a spring of the manifest, for example `spring.slow.spatial`                                                                    |
| `data-motion-layout-interrupt`                         | `carry` or `restart`: how a flight that starts during another goes on                                                          |
| `data-motion-state`                                    | the names of the app states held, as words; the element carries it even when empty                                             |
| `data-motion-state-<name>`                             | the motion of the app state `<name>`, played while the state is held                                                           |
| `data-motion-stagger`                                  | `tight`, `normal` or `loose`: the step of the stagger among the elements that start together                                   |
| `data-motion-stagger-origin`                           | `first`, `last` or `center`: the element the stagger starts from, in visual order                                              |
| `data-motion-split`                                    | `chars`, `words` or `lines`: the pieces the event plays go to                                                                  |
| `data-motion-shared`                                   | a kebab-case key: the name the element's layout is shared under                                                                |
| `data-motion-<name>` and `data-motion-<name>-<option>` | a defined trigger, by its motion, and each option it declares                                                                  |

### Presence state

The runtime writes `data-motion-phase="enter" | "rest" | "exit"` on each element in a presence; authors should not set it. Style it with Tailwind variants, for example `data-[motion-phase=exit]:pointer-events-none`.

**At rest.** When a presence, emphasis or reveal motion ends, the fields that rest at their neutral
value leave the element's inline style, and the stylesheet supplies them: `opacity` 1, `x` and `y` 0,
`scale` 1, `rotate` 0, and `draw` 1 for a shape. So `hover:scale-105` and an author class such as
`scale-[1.05]` apply at rest. A value that is not neutral stays inline: the opacity 0 of an exit until
`hidden` takes over, or the first frame of a reveal that is still out of view. A cancelled motion
releases nothing, so the next motion carries from where it stopped. Under reduced motion, or with
`--udx-motion: none`, the destination is released at once.

**Focus (WCAG 2.4.3).** An exit sets `inert` on the element, and the browser then drops focus that was inside it. When the exit starts with focus inside, pass `restoreFocus` in the presence: the element, or a function that gives it when the exit starts (`presence: { enter: 'rise', exit: 'fade', restoreFocus: () => opener }`). Focus moves there before `inert` is set; a target that cannot take focus gets `tabindex="-1"` for that move, and it is taken back when focus leaves the target. Without a target, the element stays focusable until focus leaves it or the exit ends, and development logs a warning once per element. In HTML, `data-motion-restore-focus="<selector>"` is the same option: the selector is looked up in the document when the exit starts, and an invalid selector or a match inside the element gives no target. Focus outside the element is not moved, and the exit sets `inert` at once.

### Two axes, and what a kept frame costs

`translate` and `scale` each have two channels, one per axis, and two motions on the two axes of one property (an entry on `x`
and a hover on `y`) run side by side, as described in [Triggers](#triggers). A kept frame of
`translate`, `scale`, `rotate` or `opacity` keeps its element on a compositor layer of its own in Chromium until the frame is
removed, by a `null` or an `auto` size on its channel. While two motions share `translate` or `scale`, that property is animated
on the main thread. A hold is not free, and no sentence of this documentation says it is.

### animateStyle

`animateStyle(element, what, options)`, from `@udixio/motion/animate`, plays keyframes on one element as a manual play: an event of
level 8, owned by `animateStyle`. Among events the last one started holds
a channel, so a call keeps the other channels of an earlier call. Its options are:

- `timing`, `timingBy`, `delay`, `iterations` (a whole number, or `Infinity` for a loop), `alternate` and `reduced`, as in a
  definition.
- `carry`: `true` starts from the values the element shows (the default for one keyframe); `false` starts from the first keyframe
  as written, even over a value that is shown, and jumps there on purpose (the default for a list).
- `atOnce`: the end frame is set now, with no motion, and the handle is `'finished'`.
- `atEnd`: `'keep'` (the default) leaves the last keyframe as a **kept** frame of each channel it names. It is an animation that
  stays on the element, not a value written inline: an inline style the page writes on a kept property is not seen. `'release'`
  ends the play on what is under it, a kept frame included, and leaves nothing of its own.
- `events`: dispatches `motion-start` and `motion-end` with the trigger `manual`.

The handle's `cancel()` before the end leaves nothing of the play. Its `reverse()` plays the play backwards from where it is, on one
clock for all its properties, and ends on its first keyframe as written; calling it again plays forward. To give a kept channel back
to the stylesheet, give it `null` in a play (`atOnce` for a value at rest); an `auto` size removes its kept frame too.

## Values, counters, sequences and text

### Values

A value is a continuous number that CSS can use. An element names the values it uses in
`data-motion-value`, and the runtime writes each one on that element as
`--udx-motion-value-<name>`, for as long as the element is bound. Define a value once, from
`@udixio/motion/value`:

```ts
import { defineValue } from '@udixio/motion/value';

defineValue('tilt-x', {
  source: 'pointer',
  axis: 'x',
  range: [-8, 8],
  unit: 'deg',
});
```

- `source` says where the number comes from:
  - `pointer`: the place of the pointer across the element, on `axis` `x` (the default), `y`, or `both`
    (see below). The value goes back to the middle when the pointer leaves the element.
  - `scroll`: the progress of the page's scroll, on `axis` `block` (the default) or `inline`.
  - `state`: a number the page sets, with the `value` attribute or `set()`, clamped to `range`.
- `range` gives the two ends, `[from, to]`, and defaults to `[0, 1]`.
- `timing`: a spring token, or `'none'` to write the value at once. By default the value moves with
  `spring.default.spatial` (a counter: `spring.default.effects`), and keeps its velocity when its target moves again
  (see [Timing](#timing)).
- `format` and `currency` make a `state` value a counter, see [Counters](#counters).
- `unit` (`deg`, `px`, `rem` or `%`) also writes the number with its unit, in a second variable named after the unit:
  `--udx-motion-value-tilt-x-deg` holds `0deg` at rest and `-8deg` at the left edge (`%` is named `percent`). The
  unitless variable is written too, so the unit goes in the CSS, with no `calc()`.
- `axis: 'both'`, for a `pointer` only, writes two variables, `--udx-motion-value-<name>-x` and `-y`, each on its own
  spring. One value with one name covers both axes: two values would need two names, and in HTML a nested element for
  the second. In JavaScript, the listeners are told the axis of each number, `(number, axis)`, and `current` is the x
  number.

In HTML, list the values of the element, separated by spaces:

```html
<div
  data-motion-value="tilt-x"
  style="transform: rotateY(var(--udx-motion-value-tilt-x-deg))"
>
  …
</div>
<!-- defined with axis both and unit deg: -->
<div
  data-motion-value="tilt"
  style="transform: rotateX(var(--udx-motion-value-tilt-y-deg)) rotateY(var(--udx-motion-value-tilt-x-deg))"
>
  …
</div>
```

In JavaScript, bind a value to an element yourself:

```ts
import { defineValue, value } from '@udixio/motion/value';

defineValue('level', { source: 'state', range: [0, 1] });
const meter = value(bar, 'level'); // bar: an HTMLElement; it writes --udx-motion-value-level on it
meter.set(0.8); // moves to 0.8, clamped to the range
meter.subscribe((number) => console.log(number)); // each frame; returns the unsubscribe function
meter.subscribe((number) => save(number), { perFrame: false }); // at rest, and at each change of target
meter.destroy(); // stops writing and removes the variable
```

In the frameworks: `useMotionValue` and `useMotionValueSnapshot` (React), `[udxMotionValue]`
(Angular) and the `motionValue` attachment (Svelte). `udxMotionValueChange` (Angular) emits when the
value comes to rest and when its target changes, not on each frame: to follow each frame, read the
variable, or call `subscribe()`.

Under reduced motion, or with `--udx-motion: none`, a value is written at once.

### Counters

A counter is a `state` value with a `format`. Its number is written as the variable, and also as
the text of the element that names it, formatted in the language of the nearest `lang` attribute:

```html
<data value="12480" data-motion-value="visitors">12480</data>
```

```ts
import { defineValue } from '@udixio/motion/value';

defineValue('visitors', {
  source: 'state',
  format: 'integer',
  range: [0, 100000],
});
```

- `integer`: whole numbers.
- `decimal`: as many decimals as the `value` attribute has when the element is bound: `12.50`
  has two, and at least one is written.
- `percent`: a fraction shown as a percentage, with no decimals: `0.42` is `42%`.
- `currency`: an amount in the currency named by `currency`, an ISO 4217 code such as `EUR`,
  which is required with this format and refused without it.

A counter that is out of view when the page loads starts at 0, and counts up when it scrolls
into view. A counter that is in view at load keeps its text until its value changes. A change
of its `value` attribute, or a `set()`, counts to the new number, with a spring that does not
overshoot (`spring.default.effects`).

While it counts, the element holds the number shown in an `aria-hidden` span and the final
number in a visually hidden span, so that a screen reader reads the final number. When the count
ends, the element holds one text node again. `destroy()` leaves the element on its final number.

In JavaScript, bind the counter element with `value()` as for any value, and call `set()`:

```ts
import { value } from '@udixio/motion/value';

const visitors = value(counter, 'visitors'); // counter: the <data> element above
visitors.set(13480); // counts up to 13,480 when it is in view
```

### Sequences

A sequence plays the children of one root in steps, with one handle for the whole
choreography. Define it from `@udixio/motion/sequence`:

```ts
import { defineSequence } from '@udixio/motion/sequence';

defineSequence('intro', {
  steps: {
    title: {
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
    },
    subtitle: { keyframes: [{ opacity: 0 }, { opacity: 1 }], at: '+=normal' },
    actions: {
      keyframes: [
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1 },
      ],
      stagger: 'tight',
    },
  },
});
```

- The sequence's `verb` (`appear`, the default, or `reveal`) keeps its name until the sequences are rewritten: `appear` plays when the root is bound while inserted, or on `play()`; `reveal` plays when the root enters the view, and waits in the first frames of its steps until then.
- `steps`: each named step has `keyframes` (non-empty, as for an appear motion) and, optionally,
  `timing`, `reduced`, `stagger` and `origin`, which mean what they mean for an appear motion.
  The elements of a step are the children that carry `data-motion-step="<name>"`; the elements
  of a step with `stagger` start in visual order.
- `at` places a step on the timeline:
  - without `at`, the step starts when everything before it has ended;
  - `at: '<step>'` starts it with an earlier step;
  - `at: '+=tight'`, `'+=normal'` or `'+=loose'` starts it that long after the previous step
    starts: the `--udx-motion-stagger-*` tokens, 20, 50 and 100 ms by default, multiplied by `--udx-motion-scale` as the
    durations are.

In HTML, the root names the sequence in the `data-motion` attribute, as a motion is named, and each child that is a step carries `data-motion-step="<name>"`.

In JavaScript, bind it to a root, and play it when you want:

```ts
import { sequence } from '@udixio/motion/sequence';

const binding = sequence(panel, 'intro');
const handle = binding.play(); // plays the steps from the start
await handle.finished; // 'finished' or 'cancelled'
```

`binding.handle` is the handle of the latest play. `getSequence(root)` returns the binding of a
root, and `destroy()` releases what its steps hold. In the frameworks: `useMotionSequence` (React),
`[udxMotionSequence]` (Angular) and the `motionSequence` attachment (Svelte).

Under reduced motion every delay is 0, so the steps play together, each with its reduced render.

### Gestures

A gesture moves an element with the pointer, and gives it a keyboard alternative. Define it once, from `@udixio/motion/gesture`:

```ts
import { defineGesture } from '@udixio/motion/gesture';

defineGesture('dismiss', { type: 'swipe' });
```

- `type` says what the pointer does with the element:
  - `drag` follows the pointer on `axis`: `x`, `y` or `both` (the default). It stays within its parent
    (`bounds: 'parent'`, the default), or moves freely with `bounds: 'none'`. Released, it is thrown on by
    0.2 s of its velocity, within its bounds, and glides there with the release spring.
  - `swipe` follows the pointer on `axis` `x` (the default) or `y`. Released past 40 % of its size, or at more
    than 800 px/s in its direction, it flies out and fades; released sooner, it springs back.
  - `reorder` moves the element among its siblings that carry the same gesture, on `axis` `y` (the default)
    or `x`, past each neighbour its centre crosses.
- `timing` is the spring of the release: `spring.default.spatial` by default. It is a spring only, since the release keeps the
  velocity of the pointer (see [Timing](#timing)).
- `afterFlyOut` (`swipe` only) says what happens to a swiped element once it has flown out: `hide` (the default)
  keeps it in the DOM, `aria-hidden` for assistive technology, and `remove` takes it out of the DOM, so a list needs no
  `MutationObserver`. Focus is handled for both (see below).
- `alternative` is optional: it is the one of its type, which is inferred when the spec leaves it out, and another one
  is refused. It is the keyboard alternative, which makes the gesture operable without a pointer (WCAG 2.1.1 Keyboard;
  WCAG 2.5.7 Dragging Movements requires a single-pointer alternative to a dragging movement):
  - `drag` with `arrows`: the arrow keys move the element 16 px, or 64 px with Shift.
  - `swipe` with `action`: Delete or Backspace swipes the focused element towards the end.
  - `reorder` with `grab`: Space or Enter grabs the focused element, the arrow keys of its axis move it,
    Space or Enter drops it, and Escape puts it back where it was.

The gestures module is not in the main entry: the scanner of `connectMotion()` loads it the first time a page
meets a `data-motion-gesture`, and `loadGestures()`, exported from `@udixio/motion/loaders`, loads it ahead of time.

A gesture reports through events that bubble from the element:

- `motion-dragend`, with `detail: { x, y }`, when a released drag has come to rest. It cannot be prevented.
- `motion-swipe`, with `detail: { direction }` (`'start'` or `'end'`), when a swipe is released far or fast
  enough, or Delete is pressed. It is cancelable: `preventDefault()` keeps the element where it is, and it
  springs back. Without it, the element flies out and is `aria-hidden="true"` once out of sight; removing it
  from the list is the page's job.

A swipe that flies out with focus inside the element moves that focus when the fly-out starts, before the element is
hidden or removed (WCAG 2.4.3): to the next sibling that carries the same gesture, else the previous one, else the parent,
which takes `tabindex="-1"` for the move only. The option `restoreFocus` of `gesture()` names another target (an element,
or a function that gives one when the fly-out starts; a function that gives none keeps that order), and `false` leaves focus
where it is. A listener that prevents the `motion-swipe` keeps the element, and focus with it. In HTML,
`data-motion-restore-focus="<selector>"` names the target, as it does for an exit; in the frameworks, `restoreFocus` on
`<Motion>` and `useMotionGesture`, the Angular `restoreFocus` input and the `restoreFocus` option of `motionGesture`. The move is
the one an exit's `restoreFocus` makes.

- `motion-reorder`, with `detail: { from, to }` (positions among the siblings that carry the gesture), before
  each step of a reorder, by pointer or by keyboard, Escape included. It is cancelable: `preventDefault()` means you
  render the step yourself; if nothing is rendered, the step is dropped. An app that renders its list from its state
  prevents the step and moves the item in that state; without `preventDefault()`, the binding moves the element in the
  DOM, as the demo does. Keyboard steps compose: a step pressed before the app renders the previous one starts where that
  one leaves the item, until the list changes or two animation frames pass without one; Escape walks back through every
  step of the grab. A prevented step the list has not rendered a second after the key is said as not moved.

A reorder announces each keyboard step in a visually hidden live region (`[data-udx-motion-live]`, with
`role="status"`), which exists while a reorder is bound: `Grabbed. Position 2 of 5.`, `Moved. Position 3 of 5.`,
`Dropped. Position 3 of 5.` or `Cancelled. Position 2 of 5.`. The region reads the place from the list: each time the list
gives the held item a new place, it says `Moved. Position N of M.`, whether the step was prevented or not, so a framework
that renders the step later is said once it has rendered. Nothing is said while a prevented step waits; when nothing has
moved the item a second after the key, the region says `Not moved. Position 2 of 5.`. Space and Escape say the place the
item ends at, once the list holds it.

While it is held, by the pointer or by the keyboard, the element carries `data-motion-dragging`, a presence attribute that
the runtime removes when the element is let go.

In HTML, `data-motion-gesture` names the gesture of the element, and `connectMotion()` binds it as it binds
`data-motion`. An element carries one gesture at a time:

```html
<div data-motion-gesture="dismiss">…</div>
```

In JavaScript, bind a gesture to an element yourself:

```ts
import { gesture, getGesture } from '@udixio/motion/gesture';

const binding = gesture(card, 'dismiss'); // card: an HTMLElement; throws for a name that is not defined
// gesture(card, 'dismiss', { restoreFocus: () => list }) sends the focus a swipe holds to `list`.
binding.type; // 'drag', 'swipe' or 'reorder'
binding.offset; // { x, y }, in px: where the element is held
binding.reset(); // back to its place, with the release spring, and visible again
getGesture(card); // the binding of the element, if any
binding.destroy(); // gives back what the gesture set on the element
```

In the frameworks: `useMotionGesture` (React), `[udxMotionGesture]` (Angular), with its `udxDragEnd`,
`udxSwipe` and `udxReorder` outputs, and the `motionGesture` attachment (Svelte).

The spring that steps a gesture is public: `stepSpring(state, target, dt, params)` advances a `SpringState` (`{ x, v }`, a position and a velocity) towards `target` by `dt` seconds, in place, with the damping and stiffness of a `SpringParams`. A spring keeps its velocity when its target moves. Both come from the gesture entry:

```ts
import { stepSpring, type SpringState } from '@udixio/motion/gesture';
```

### Text

A trigger with `split` on its element cuts the text of that element into pieces, and its event plays (`presence`, `inView`, `change` and manual plays) play on the pieces, in the order of the text. `split` is `words`, `chars` (the letters, as graphemes) or `lines`. Without a `stagger` the pieces stagger at `tight`, and the element's `stagger` replaces that step. The step and the cap of that stagger are multiplied by `--udx-motion-scale`, as the durations are:

```html
<h2 data-motion-in-view="rise" data-motion-split="words">…</h2>
```

The original nodes move into a visually hidden copy, which keeps their semantics (`em`, `strong`, `abbr`), and the
cut copy that the eye sees is `aria-hidden="true"`: a screen reader reads the text once, as written. A change of the
text is cut again. An element that holds an interactive descendant (`a[href]`, `button`, `input`, `select`,
`textarea`, `[tabindex]`, `[contenteditable]`) is not split: it plays whole, and a development warning says why.
`lines` groups the words by their position, and a resize rebuilds the lines once the motion in progress has ended.

Under reduced motion, or with `--udx-motion: none`, the text is not split: the element plays whole, with the reduced form of its trigger.

The split lives in `@udixio/motion/text`, which the main entry loads the first time a split definition is bound.
`loadText()`, exported from `@udixio/motion/loaders`, loads it ahead of time. `splitText(element, { by })` cuts an element by
hand and returns `undefined` when it has no text or an interactive descendant; `getSplit(element)` returns its split,
and `revert()` puts the original nodes back in place. Both come from `@udixio/motion/text`. If the text module does not load, a split motion plays its element whole, and in development a warning says so once per page; the next bind tries again once two seconds have passed since the failure.

### SVG

A trigger binds on an SVG element as it does on an HTML one, with three exceptions: a layout trigger is refused there, since it needs a box; a split plays the element whole, since its text is not cut; and values, sequences and gestures bind to HTML elements only. Two visual fields are for shapes and paths:

- `draw`, from 0 to 1, draws a path or a basic shape from nothing to its whole stroke. It sets `pathLength` to 1 and the dash of the stroke. A finished draw at 1 gives both back to the author at rest, and a binding gives them back when it is destroyed. Two motions that draw one shape share its `pathLength`: it stays 1 while either draws, and the dash of the last one written stays. The preset `trace` is a draw from nothing to the whole stroke. Another element keeps its stroke, with a development warning.
- `along`, from 0 to 1, moves an element along the `offset-path` its CSS gives it, by writing `offset-distance`.

Under reduced motion an entry or an exit with `draw` sets its stroke at once and fades only the opacity, and an `along` moves at once and fades in place.

```ts
import { defineMotion } from '@udixio/motion';
import { morph } from '@udixio/motion/svg';

// Along: the element travels from the start of its offset path to its end
defineMotion('travel', { keyframes: [{ along: 0 }, { along: 1 }] });

// Morph: the d of the path becomes the d of another shape
const handle = morph(icon, 'M7 5 H10 V19 H7 Z M14 5 H17 V19 H14 Z');
await handle.finished; // 'finished' once the shape is there
```

`morph(path, to, { timing, precision })`, from `@udixio/motion/svg`, morphs the `d` of a path into the `d` of another
path element, or into a `d` string. Both shapes are resampled with anime.js, a dependency of the package, so they need
not have the same number of points. The default timing is `spring.default.spatial`; a curve (see [Timing](#timing)) is
its own easing. `precision` is the number of points per unit of length the shapes are sampled at, and 0 morphs the two
strings as they are. The handle ends when the shape is there, and then the path carries exactly the `d` of the target.
`cancel()` leaves the shape where it is. Under reduced motion, with `--udx-motion: none` or a zero motion scale, the
shape is set at once. The path must be inside an SVG.

An element that is already on the page when the runtime connects keeps the `offset-distance` its CSS gives it, which is
the start of its path unless the CSS says otherwise: set `offset-distance: 100%` on a travel that should rest at its end.

## Markup and frameworks

### HTML

Each trigger has its attribute: `data-motion-<trigger>` holds the motion, and `data-motion-<trigger>-<option>` gives an option (the table is in [Triggers](#triggers)). A trigger that is given several times on one element is several attributes, so that a list item carries a presence, a layout and a stagger together:

```html
<section data-motion-presence="rise">Enters when inserted</section>
<button type="button" data-motion-press="dip">Save</button>
<li data-motion-presence="rise" data-motion-layout data-motion-stagger="normal">
  …
</li>
```

```ts
import { connectMotion } from '@udixio/motion';
import '@udixio/motion/presets';

// Once per page. Returns a function that disconnects and destroys the bindings.
const disconnect = connectMotion();
```

The app states of an element are written in `data-motion-state`, as the names it holds, and each name's motion is its `data-motion-state-<name>`:

```html
<button type="button" data-motion-state-saving="shake" data-motion-state="">
  Save
</button>
```

`connectMotion()` binds the elements under `document` and keeps them in step with the DOM:

- An inserted element plays its entry, unless it is inserted with `hidden`.
- Setting `hidden` plays the exit. The attribute stays, and the element remains displayed and `inert` until the exit ends. With focus inside the element, `data-motion-restore-focus="<selector>"` names where focus goes: the exit moves it to the element the selector matches, outside the element, before `inert` is set (WCAG 2.4.3). Without a match, `inert` waits until focus leaves the element or the exit ends.
- Removing `hidden` plays the entry.
- A change of `data-motion-state` applies the app states it names, and a change of an element's motion plays its new trigger.
- Adding or removing `data-motion-loop-paused` pauses or resumes a loop.
- An element present at connect plays no entry. An `inView` element waits in its first frame while it is out of view, and a loop starts at once. A scroll starts at once where its progress is measured; where the browser runs it on a scroll-driven timeline, the browser binds it to its range at the next frame, and the element keeps its own style for that frame. An element removed from the root is destroyed.
- An unknown name leaves the element untouched. In a development build, `connectMotion({ development: true })` makes an error name the missing motion, and the element is bound once that name is defined.

### JavaScript

`attach(element, triggers, options?)` binds one element, and returns the `Attachment` that updates and detaches it:

```ts
import { attach, attachmentsOf, getBinding } from '@udixio/motion';
import '@udixio/motion/presets';

const attachment = attach(panel, { presence: 'rise' }); // the entry plays: the element is present
const done = await attachment.setPresent(false); // 'finished' or 'cancelled'
attachment.binding('presence')?.active; // whether the element is present
attachmentsOf(panel); // every attachment of the element
getBinding(panel, 'presence'); // the binding of one trigger
```

- `setPresent(present)` plays the exit or the entry and resolves to `'finished'` or `'cancelled'`. It never rejects; on any failure the element is left in its destination state.
- `update(what)` gives new values: a trigger whose value changed is attached again, and the others are kept. A trigger whose value is `undefined` or `null` binds nothing.
- `play(motion)` plays a motion now, as a manual event; `play({ trigger: 'change' })` replays the motion of a trigger that replays. Both return the handle of the play, whose `reverse()` works as the registry's does.
- `detach()` ends every trigger of the attachment: its claims end, and nothing is left on the element. A destroyed binding is inert.
- `attach` takes `{ boxless: true }` as its second option when the element has no box of its own (see [Boxes](#boxes)).

The engine is part of the main entry: `attach` binds in its call. The scanner of `connectMotion()` loads the attributes entry, `@udixio/motion/attributes`, the first time it meets a `data-motion-<trigger>` attribute. A trigger whose value is `undefined` or `null` binds nothing, as if it were left out, and development does not report it.

### Without a bundler

The built files run in a page with no bundler. Serve `dist/` with the page (or from a CDN that mirrors the
package), and map the specifiers of the entries you import in an import map:

```html
<script type="importmap">
  {
    "imports": {
      "@udixio/motion": "/vendor/motion/dist/index.js",
      "@udixio/motion/presets": "/vendor/motion/dist/presets.js"
    }
  }
</script>
<script type="module">
  import { connectMotion } from '@udixio/motion';
  import '@udixio/motion/presets';

  connectMotion();
</script>
```

- The other files of `dist/` are imported by the entries, relative to their own URL: they need no mapping.
- anime.js is needed only by the entries that animate with it (`svg`, `providers/animejs`); map `animejs`
  (and `animejs/svg`, which an import map maps to `dist/modules/svg/index.js`, a file of the anime.js package) when you import them.
- A page has no `process`, so the development checks (the reports, and the warnings of the build-time checks) are off
  there, as in a production build. The refusals are not among them: a definition throws on a page too, and a spec given inline
  to `attach`, to `play` or to an adapter plays nothing, in every build. A development build of a bundler keeps the reports on,
  see [Development](#development). In such a build, `connectMotion({ development: true })` reports the runtime messages, such as an unknown
  name; without the checks, it reports none of them: `development` only silences the reports a build with the checks makes.

### Frameworks

Each framework adapter binds the triggers to its element and forwards the values that change to the attachment. The adapters hold no animation: each motion is defined and timed by `@udixio/motion`. They live in `@udixio/ui-react` (the `Motion` and `Presence` components), `@udixio/ui-angular` (the `Motion` directive and its inputs) and `@udixio/ui-svelte` (the `motion` attachment and the `presence` transition). Each trigger is written in its framework as its own input, named after the trigger, and the target as its own input too.

React, with the `Motion` component. `as` is the element to render (a `div` by default), and its props are the props of that element, with the triggers and the target:

```tsx
import { Motion, Presence } from '@udixio/ui-react';

function Sheet({ open }: { open: boolean }) {
  return (
    <Presence>
      {open && (
        <Motion key="sheet" presence="rise" hover="dip">
          …
        </Motion>
      )}
    </Presence>
  );
}
```

`Presence` keeps a child that leaves rendered until its exit has played, then removes it. A list of items exits item by item, as in [Lists](#lists).

Navigation and content (menus, tab panels, accordions) stay in the DOM, so that their links and text are in the server HTML: give them `present`. `<Motion as="ul" presence="fade" present={open}>` is rendered `hidden` while absent, from the server HTML on; when `present` turns false it stays displayed while its exit plays, then `hidden` hides it; when it turns true, `hidden` goes and the entry plays. Transient UI (toasts, dialogs, list items) is rendered conditionally in a `Presence`.

A change of a value that a trigger watches is given to the trigger: `<Motion layout={{ watch: wide }} style={{ width: wide ? 480 : 240 }}>` re-plans its flight once the new width is applied. A step of a sequence takes `sequenceStep`: `<Motion as="h3" sequenceStep="title">` in the root that `useMotionSequence` binds. For a replay from a control, `motionRef` gives the controls of the element's triggers (`play` and `getBinding`). An element that a `Presence` manages is rendered while it is present or leaving, so do not unmount it yourself.

Angular, with the `Motion` directive. Each trigger is an attribute, named after the trigger:

```html
@if (open()) {
<div udxPresence="rise" udxHover="dip">…</div>
}
```

Add `Motion` to the component's `imports`. Angular keeps the element until its exit has played, then removes it. Bind `[udxMotionState]` to the value that changes, and `udxLayout` or `[udxLoop]="{ motion, paused }"` for the other triggers. Navigation and content stay in the DOM with `[udxMotionPresent]`: `<ul udxPresence="fade" [udxMotionPresent]="open()">` is `hidden` while absent, in the server HTML too, and is hidden once its exit has played and shown again with its entry. The steps of a sequence keep `data-motion-step`.

Svelte, on an element of an `{#if}` block. The triggers are the object of the `motion` attachment, and the values that change are read through its second argument:

```svelte
<script lang="ts">
  import { motion, presence } from '@udixio/ui-svelte';

  let { open, count } = $props();
</script>

{#if open}
  <div {@attach motion({ presence: 'rise' }, () => ({ state: count }))} transition:presence>…</div>
{/if}
```

`transition:presence` keeps the element until its exit has played. A change of `state` plays the app state it names. For a replay from a control, take the element with `bind:this` and call its attachment's `play()`. Navigation and content stay in the DOM with `present`: `<ul hidden={!open} {@attach motion({ presence: 'fade' }, () => ({ present: open }))}>` is hidden once its exit has played and shown again with its entry. The server runs no attachment, so `hidden={!open}` is what hides it in the server HTML.

In development the adapters bind with `development: true`, so a misspelt name, an invalid spec or an exit that holds focus is reported on the console in every framework, as `connectMotion({ development: true })` reports it in HTML.

Hydrated server content: React treats it as already in place, so it plays no entry. An element already at rest (`data-motion-phase="rest"`, which the Angular server render writes on the elements it renders present) is bound at rest, so that no entry replays on hydration. Give `enterOnAttach: false` in the presence to ask for the same for any element, and `true` or the default to play the entry anyway. The Svelte attachment settles the content the page had before it, so server content plays no entry; an element that a script inserts plays its entry.

### Boxes

An element declared with no box gives its motion to its box, `motionBox(element)`: its direct child marked
`data-motion-box`, else its first element child, by the same rule again. That is how a component takes a motion with no
wrapper box. An element is declared with no box by one of three signals, all read without the computed style:

- its own style says `display: contents` (`style="display: contents"`);
- the binding says so: `attach(element, { presence: 'fade' }, { boxless: true })` (and `gesture(element, name, { boxless: true })`), what an
  adapter passes for a host it knows;
- it carries `data-motion-box="child"`: the wrapper React's `<Motion as={Button}>` renders, every Udixio Angular component's
  host, HTML and third-party wrappers.

`data-motion-box` is one vocabulary: `"child"` on an element says "my box is a child"; on a child of an element with no box,
the attribute (empty or any other value) says "this is the box"; `"none"` says "I have no box to give" (see below).
The marker is read only on a direct child of an element with no box. An element that is `display: contents` by a stylesheet
only is not declared: its motion stays on it, and development reports it once ("has no box (display: contents): declare it so
its motion goes to its box"). Development also reports, once, an element with no box and several element children, none
marked ("several children: mark the box with data-motion-box"). The binding is found from the element and from its box
(`getBinding`), and the adapters and the trigger attributes follow a new box rendered in place of the old
one (a Button that becomes a link), at rest. A gesture follows its box too, in the same binding, at once: a pointer that holds
the element goes on with the new box, which gets the pointer capture and the current offset; a hold the engine cannot
carry to the new box ends there with the release spring.

**The host carries the state, the box carries the pixels.** On an element declared with no box, `hidden`,
`data-motion-presence` and `inert` (and the focus an exit moves out) stay on the element: the one the author wrote, and the
only one the server renders. The animated styles go to its box, and so do a gesture's listeners, `touch-action`, the
`tabindex` of its keyboard alternative and its `translate`; the element is the one a reorder moves in its list, a swipe
removes or hides from assistive technology (`aria-hidden`), and the gesture events are dispatched on (`getGesture` finds the
binding from both).

**`hidden` hides an element with no box.** `[hidden]` does not win over an author's `display: contents` (an inline style, or
a stylesheet rule that does not yield to it), so one rule makes it effective: the exit of an element whose own display is
`contents` (the adapters' `present`, `hidden` on an element with a trigger) ends with `display: none`
held inline in place of its own display, and showing it gives its display back. Before any script runs, only the stylesheet
can hide it: give a host that the server renders absent its `display: contents` with a rule that yields to `[hidden]`, as
the Udixio Angular hosts do (the class `[&:not([hidden])]:contents`) and as `<Motion as={Component}>` does (its wrapper has
no `display: contents` while it is absent):

```html
<div
  data-motion-presence="fade"
  data-motion-box="child"
  class="[&:not([hidden])]:contents"
  hidden
>
  <article class="card">…</article>
</div>
```

### No box to give

`data-motion-box="none"` on an element says it has no box to give: a component whose surface is in a
portal or the top layer (a Tooltip, a Dialog, a modal SideSheet, an AnchorPositioner, a ContextMenu). A motion bound there binds nothing,
and development says so, pointing to the component's own `motion` prop. Without it, the motion would move the component's
anchor or nothing at all. React's `<Motion as={X}>` renders its wrapper with it when the component declares
`X[MOTION_BOX] = 'none'` (`MOTION_BOX` is `Symbol.for('udixio.motion.box')`, so `<Motion>` reads it without importing the
component), or a function of its props: Tooltip, AnchorPositioner, ContextMenu, Dialog, and SideSheet when it is modal. In Angular,
the hosts of `udx-anchor-positioner`, `udx-context-menu`, `udx-dialog` and a modal `udx-side-sheet` carry it (a tooltip is a directive on
the author's own element). In Svelte, the attachment reaches the component's root: a ContextMenu's root carries it, while a
Dialog, a SideSheet and an AnchorPositioner take the attachment on their own surface, which is their box even in a portal.

### Reserving channels

A component that animates its own element holds the channels it animates there with `reserveMotion(element, { channels?, presence?, layout? }, owner)`, and releases them with `release()` when it is destroyed. `channels` names the channels as the component writes them (`opacity`, `scale`, `translate`, `width`, `height`): a reserved `scale` covers `scaleX` and `scaleY`, a reserved `translate` covers `x` and `y`. `presence` and `layout` hold those triggers on the element. A motion that writes a reserved channel, or that takes a reserved presence or layout, is refused, and the other triggers stay free: development names the word and the owner, as `"<word>" ignored: <owner> animates <channel> on this element` or `"<word>" ignored: <owner> already holds the presence of this element`. `inspect().reservations` lists each reservation with its owner, its channels, its presence and its layout. An attachment made with its component's own reservation (`attach(…, { reservation })`) is not refused by it, nor by another live reservation of the same owner; a reservation of any other owner still refuses what it holds.

## Reduced motion, and motion that moves by itself

### Turning motion off, or reducing it

- `--udx-motion: none` on an element or an ancestor applies the end state without animating. Tailwind: `md:motion-none`.
- Under reduced motion (`prefers-reduced-motion: reduce`, or `<html data-motion-policy="reduce">`), each trigger plays its reduced form (the table in [Triggers](#triggers)): a presence fades, a hover, a press, a focus, an app state and an `inView` show their end frame at once, and a change, a layout, a scroll, a pointer and a loop do not play. A scroll stays still, and a loop does not play: the `loop` trigger shows nothing under reduced motion. The repeating fade is for a repeating `animateStyle` or manual play with `reduced: 'fade'` (`iterations` above 1, or `Infinity`): it repeats the opacity on the motion's own timing, and an enter sets its other properties at once to the frame the play ends on, while an exit keeps them.
- Under reduced motion, or with `--udx-motion: none` on the element, a gesture's release is written at once, with no glide.

### Reduced motion in code

`@udixio/motion/policy` gives the policy the motions follow: motion is reduced when `<html data-motion-policy="reduce">` is
set, or else when the system asks for it (`prefers-reduced-motion: reduce`). `auto`, an absent attribute and an unknown value
follow the system. On the server it is never reduced.

- `motionPolicy.reduced` reads it at any time.
- `watchMotionPolicy(onChange)` calls `onChange(reduced)` with the current value at once, then on each change of the
  attribute or of the system setting, and returns a function that stops watching.

```ts
import { watchMotionPolicy } from '@udixio/motion/policy';

const stop = watchMotionPolicy((reduced) => {
  carousel.toggleAttribute('data-still', reduced);
});
// later
stop();
```

In React, the two make a store:

```tsx
import { useSyncExternalStore } from 'react';
import { motionPolicy, watchMotionPolicy } from '@udixio/motion/policy';

const reduced = useSyncExternalStore(
  watchMotionPolicy,
  () => motionPolicy.reduced,
  () => false,
);
```

`motionPolicy` is a store with a lease, which `watchMotionPolicy` takes and gives back for you: `retain()` starts listening,
`subscribe(callback)` calls back after each change while a lease is held, and the last `release()` stops listening and drops
every subscription. The frame runtime holds its own store of the same shape, `getMotionRuntime().policy`, and
`createMotionPolicy()` makes another one.

### Autoplay: running while active

Content that moves by itself (a carousel that advances, a demo that plays, a ticker) should run only while someone can see
it, and not at all under reduced motion. `watchActive` from `@udixio/motion/active` tells when an element is **active**: in
the view, in a shown tab, and with motion not reduced. It calls `onChange(active, state)` when that changes, and when the
reason does; `state` holds the three conditions, `{ inView, pageVisible, reduced }`. The first call reports the current state
once the browser has measured the element, a frame later. It returns a function that stops watching.

```ts
import { watchActive } from '@udixio/motion/active';

let timer: ReturnType<typeof setInterval> | undefined;
const stop = watchActive(
  carousel,
  (active) => {
    clearInterval(timer);
    if (active) timer = setInterval(showNext, 5000);
  },
  { threshold: 0.35 },
);
// later
stop();
clearInterval(timer);
```

Each time the carousel becomes active again, it waits a full five seconds before the next panel.

`threshold` is the fraction of the element's area that must be in the view: 0, the default, for any part of it, up to 1 for
all of it. An element taller or wider than the view reaches at most the fraction the view can hold, so keep it low for a tall
element. Under reduced motion, show the resting state (the first panel) rather than freezing on the current one: `state.reduced`
tells this case from the others.

`watchActive` does not know about the visitor: pause too while the pointer or keyboard focus is on the element, and offer the visitor
a way to stop content that moves for more than five seconds. An element that moves inside a box that
clips it (`overflow: hidden`) can watch that box instead: `viewedBox(element)` from `@udixio/motion` gives it, as a loop does.

### Motion per breakpoint

Each trigger of `attach()` and of the trigger attributes (`data-motion-presence`, `data-motion-hover`, `data-motion-in-view` and so on) has a variable of its own, `--udx-motion-<word>`. It is read from the computed style each time the trigger plays, and names the motion that trigger plays in place of the one it is bound with. The words are `enter` and `exit`, the two phases of a presence, then the name of each trigger: `change`, `in-view`, `hover`, `focus`, `press`, `scroll`, `pointer` and `loop`. An app state reads `--udx-motion-state-<name>`, and a defined trigger reads `--udx-motion-<name>`. The name of any defined motion fits:

```html
<li class="card" data-motion-presence="rise"></li>
```

```css
@media (min-width: 48rem) {
  .card {
    --udx-motion-enter: fade;
  }
}
```

Here the card rises in below `48rem`, and fades in from `48rem` up. Each trigger reads its variable when it plays: a presence at its entry or its exit, an event at each occurrence, a change at each change, a state when it becomes active, a driver when its drive is made, a loop when it starts, and an `in-view` element when it holds its first keyframe and again when it plays. `none` turns the trigger off, and an empty variable keeps the bound motion. A trigger bound with no motion plays nothing, whatever its variable says. A name that names no motion that plays is reported once per element and value in a development build, and the bound motion plays. An exit with no motion of its own plays the entry backwards, and `--udx-motion-exit` replaces that backwards motion alone, so the entry stays as it is. `--udx-motion: none` on an element or an ancestor still switches its animations off, whatever these variables name.

Tailwind sets the variable of a trigger by breakpoint, with one utility per trigger:

```html
<li data-motion-presence="rise" class="md:motion-enter-[fade]"></li>
```

Here the element rises in below `md`, and fades in from `md` up; its exit plays the entry backwards, so it fades out too.

### Scope: inspect and revert

`@udixio/motion/scope` holds two functions that the main entry does not load, and the registries a tool reads to list what a page defined:

- `revert(root = document.documentElement)` destroys every motion under `root`, the root included: presence, change, layout, inView, scroll, loop, pointer, app states, values, gestures and sequences. Each element is left in its stylesheet state. A connection that covers `root` stops observing it, and a connection made afterwards binds it again. Use it to tear down a section of a page, or in a test.
- `inspect(root = document.documentElement)` returns a plain report for development: the reduced-motion policy (and its source), each attachment with its element (a short CSS path), its bindings per trigger (trigger, contract, active, and the motion's name or inline), its claims per channel (channel, level, source and top), the values, gestures, sequences and reservations (with their owner), and the defined motions. It changes nothing. Importing the entry also sets it as `udixio.motion.inspect` in development builds.
- `definedMotions()` and `definedTriggers()` list the names defined so far; `onMotionDefined(listener)` and `onTriggerDefined(listener)` call `listener` with each name defined after them and return the function that stops them. `BUILT_IN_TRIGGERS`, `BUILT_IN_FACTS`, `DEFINED_TRIGGER_FACTS`, `STARTING_TRIGGERS`, `RESERVED_TRIGGER_WORDS` and `RESERVED_TRIGGER_PREFIXES` are the trigger tables the validator reads. `resolveMotion(name)` and `resolveTrigger(name)` give the definition under a name (undefined while none is defined), and `readMotion(source)` gives the reading of a motion as the runtime plays it, or the reason it cannot be read.

### Loaders

`@udixio/motion/loaders` holds the loaders of the entries a page loads on demand: `loadLayoutEngine`, `loadValues`, `loadSequences`, `loadGestures`, `loadText`, `loadStates`, `loadDrivers`, `loadAttributes` and `loadAxisSplit`; each but `loadLayoutEngine` has its `…Module()` reader (the module once loaded, or `undefined`). The main entry calls them itself when a page first needs a feature; a page imports them only to load a feature ahead of its first use.

### Current limits

The package is under construction, so:

- Every trigger of the table in [Triggers](#triggers) is built, and the presets are the ten of [Presets](#presets).
- At the end of a presence, change or inView motion, the end values stay inline on the element
  (`opacity`, `translate`, `scale`, `rotate`). A class that sets the same property on that element
  is overridden until the binding is destroyed. A loop and a scrub write nothing inline: while
  they run, their animation overrides the same property.
- Preset values are not calibrated yet.
- A value's number is rounded to four decimals. A `pointer` value is read over its element only.
  A `scroll` value follows the scroll of the window, not that of a scrolling element inside the page.
- A counter's number is the only text of its element: once the counter moves, the content of the
  element is replaced by it.
- A sequence is validated in every build, as a motion is. Within a step, the delays of a
  stagger are capped at `--udx-motion-stagger-max`, as for lists; the delays of `at` are not. The scale multiplies the
  steps, the cap and the offsets of `at` alike, as it multiplies durations.
- A child that belongs to a nested sequence is not a step of the outer one.
- A gesture writes the `translate` of its element, and its `opacity` while a swipe flies out. An author's
  `translate` on that element is overwritten while it is bound, and `destroy()` gives back what the gesture wrote.
- `touch-action` is set when the gesture is bound (`none` for a free drag, `pan-y` on the x axis, `pan-x` on the y
  axis), so a touch screen does not scroll the page instead of moving the element; it is given back on `destroy()`.
  `user-select` is `none` only while a pointer holds the element.
- A keyboard nudge of a drag moves the element at once, without a glide; a keyboard step of a reorder glides.
- A drag is bounded by the content box of its parent, measured when the pointer grabs the element and at each
  nudge of a key. A reorder moves an element among the siblings that carry the same gesture, under the same
  parent: an element with no parent cannot be reordered, and development reports it.
- A swipe that is not prevented stays in the DOM, with `aria-hidden="true"`; removing it is the page's job.
- A gesture's spec is validated in every build, as a motion is.
- A split element's children must not be added or removed by a framework: its text changes are followed, its
  elements are not.
- `lines` falls back to `words` when the text holds an element other than `br`.
- Joining scripts (Arabic, Indic, Thai and the like) are split by words in `chars`, so that no letter loses its form.
- The box of an element (`motionBox`) is found from its signals when the motion is bound: a display that changes
  afterwards (a class such as `md:contents` that applies at another width) is not followed, and the motion stays where it
  was bound until it is bound again.
- In Safari (WebKit), when an element flies because a neighbour was removed, its flight starts a few milliseconds ahead of the place it had, up to one frame of the move when the removal is made in an event handler. There is nothing to set: the move ends at the same place and time.

## Development

Inside the workspace, the `development` export condition resolves to the
TypeScript sources in `src/`. Build the published output with:

```sh
npx nx build @udixio/motion
```

The published output has two builds. The default build (`dist/`) runs the development checks only where
`process.env.NODE_ENV` is not `production`; `isMotionDevelopment()` says whether they are on. The `development` build (`dist/development/`), which the `development`
export condition selects (Vite's dev server, webpack in development mode, `node --conditions=development`), always runs
them, even in a browser with no `process`. Both are built by the same command (`vite build`, then
`vite build --mode development`).

Run the tests with:

```sh
npx nx test @udixio/motion
```

Measure the weight of the two reference pages of the 2026-11-29 comparison from the built output (after `npx vite build`) with `node scripts/page-weight.mjs`, which prints a table, or with `--json`. For each page it reports what the page loads once its first animation has run: the files its static imports reach, gzipped together (`afterFirstAnimationBytes`), and the sum of those files gzipped one by one (`chunkBytes`). A dynamic import is not followed. The figures are reported, never a limit.

### Experimental M3 spring tokens

`defineTokens()` returns the expressive scheme; `defineTokens({ scheme: 'standard' })`
selects the standard scheme for a product. Access the physical parameters as,
for example, `tokens.spring.fast.spatial.dampingRatio` and `.stiffness`.
`fallback.duration` is in milliseconds and `fallback.easing` is the official
M3 CSS cubic-bezier approximation. It is a last-resort approximation for
uninterrupted motion, not an equivalent physical spring. `linear.duration` (ms)
and `linear.easing` give a CSS `linear()` approximation of the unit-mass,
zero-initial-velocity analytical response. Its duration bounds the remaining
settling error to 0.1%; the 26 stops approximate the response to 0.2% for
each official token, with an exact final value of 1. The curves are generated
from `scripts/spring-source.json` by `node scripts/generate-springs.mjs`;
`node scripts/generate-springs.mjs --check` verifies they are current. Use the official fallback where `linear()` is unavailable.

This is a provisional token-data foundation, not a complete F1 implementation:
automatic runtime resolution of timing references, custom easings, Tailwind and framework syntaxes remain future work. The API shape may change
when the shared motion model and provider contracts are designed.

Choosing a spring. The fast spatial spring overshoots its target by about 9.5 %, the default and slow spatial springs
by about 1.5 %, and the effects springs not at all. Use the fast spatial spring only on transforms of small pieces: a
switch thumb, a small scale, the items of a FAB menu. Do not use it on layout edges with clipped content (height or
width), on corner radii, or on an indicator that travels more than about 50 px: the overshoot reads as a glitch there.
A size that collapses to 0 (a height or a width) moves on the effects spring of the same speed: a spatial spring
overshoots past 0, and the overshoot is clamped at full speed. Components do this when they close or collapse, through
`collapseTimingOf` in `@udixio/core`. The motion runtime does not choose the timing by value: a timing you set applies to
every field, so a `scale` that a spatial spring takes to 0 dips below 0 and mirrors the element for a moment. The default
timing of an exit (`presence: { exit }`) is the effects spring, so an exit to 0 does not overshoot unless you set a spatial timing.

### Static CSS spring tokens

Import `@udixio/motion/motion.css` in the document to expose six pairs:
`--udx-motion-spring-{fast,default,slow}-{spatial,effects}-{duration,easing}`.
For example, use `transition-duration: var(--udx-motion-spring-fast-spatial-duration)`
and `transition-timing-function: var(--udx-motion-spring-fast-spatial-easing)`.
The document defaults to expressive; set `data-motion-scheme="standard"` on
`<html>` to select standard. The CSS scheme and the scheme passed to
`defineTokens()` are independent; configure both when using both APIs.

The stylesheet starts with official cubic-bezier fallback pairs and switches both
values to the generated `linear()` pair when the browser accepts that syntax.
This detection concerns CSS only. Consumers must apply their own reduced-motion
policy before using these values; the tokens do not disable animations.
The stylesheet is static and works in server-rendered HTML without JavaScript.

The `motion-css` line of size-limit measures the built stylesheet, and no line has a limit: `size-report.json` records its figure. The curve tokens brought
the single-preset baseline to 2.276 kB minified and gzipped, and the manifest is 2.031 kB. The motion package selects its
own size-limit preset so esbuild runs once; the former inherited root configuration loaded it twice. Run
`npm run size --workspace @udixio/motion` after building: it fails on a broken export map or a stale report, never on a figure.

### Experimental spring resolution

`resolveSpring` selects the complete duration and easing pair for a `SpringRef`.
The product chooses one scheme and supplies explicit support for both exact curves;
`linear` is preferred, and an error is thrown if neither is supported. `source` is
metadata, not part of `MotionTiming`. For example, with the WAAPI provider:

```ts
import {
  defineTokens,
  resolveSpring,
  type MotionScheme,
  type MotionTiming,
} from '@udixio/motion';
import { waapiProvider } from '@udixio/motion/providers/waapi';

const scheme: MotionScheme = 'expressive'; // product configuration
const token = defineTokens({ scheme }).spring.fast.spatial;

function animateIfAllowed(target: HTMLElement, reducedMotion: boolean) {
  // Apply the product's reduced-motion policy before using the raw provider.
  if (reducedMotion) return;
  const css = target.ownerDocument.defaultView?.CSS;
  if (!css || typeof css.supports !== 'function') return; // support unknown
  let linear: boolean;
  let fallback: boolean;
  try {
    linear = css.supports('animation-timing-function', token.linear.easing);
    fallback = css.supports('animation-timing-function', token.fallback.easing);
  } catch {
    return;
  } // support unknown
  const resolved = resolveSpring('spring.fast.spatial', {
    scheme,
    support: { linear, fallback },
  });
  const timing: MotionTiming = {
    duration: resolved.duration,
    easing: resolved.easing,
    delay: 0,
  };
  return waapiProvider.animate({
    target,
    keyframes: [{ x: 0 }, { x: 100 }],
    timing,
  });
}
```

CSS detection establishes syntax acceptance in that document, not rendering fidelity
or support by WAAPI, anime.js, or another backend. Check those backends separately.
On the server provide a known backend policy or defer resolution until the client;
unknown support is neither true nor false. Server and hydration choices can differ.
A stale capability can be rejected by the provider before mutation; detect again
and resolve again when appropriate. The raw provider does not apply reduced-motion policy.

The generated `linear()` curve's 0.2% error bound applies to the analytical
zero-initial-velocity response over its own duration, not to the official cubic-bezier
fallback (approximately 6–10% error in the examined cases). Neither promises velocity
continuity on interruption. SpringRef runtime integration remains future work.

### Experimental distance and stagger tokens

`defineTokens()` exposes `distance.sm`, `distance.md`, and `distance.lg`
(8, 24, and 64 CSS pixels), and `stagger.tight`, `stagger.normal`,
`stagger.loose`, and `stagger.max` (20, 50, 100, and 400 milliseconds).
These values are provisional, have low confidence, and require visual calibration;
they do not come from M3. The stylesheet exposes the same values as inherited
`--udx-motion-distance-{sm,md,lg}` and
`--udx-motion-stagger-{tight,normal,loose,max}` custom properties. These are
registered as inherited `<length>` and `<time>` properties at document level,
with root declarations as a fallback where `@property` is unsupported. They may
be overridden through CSS specificity. `stagger.max` caps relative start delay,
not the end time of the last animation.

Tokens alone do not implement motion policy: consumers must suppress nonessential
translation and stagger under reduced motion, rather than relying on a smaller
distance. The stylesheet supplies `--udx-motion-scale` for policy-aware consumers.

### Document motion scale

Import `@udixio/motion/motion.css` once in the document stylesheet (outside
shadow roots). It registers `--udx-motion-scale` as an inherited number,
defaulting to `1` and to `0` when `prefers-reduced-motion: reduce` is active or
`data-motion-policy="reduce"` is set on `<html>`. The value `auto`, an absent
attribute, and unrecognized values follow the system preference; `auto` does not
override a reduced system preference. A plain
`:root` declaration supplies the same values in browsers without `@property`.
The CSS is static and can be included in server-rendered HTML without JavaScript.
This entry supplies token values and the scale. A motion multiplies its durations and its delays by the scale, and never a distance: at 0.5 a presence, a change, an inView, a loop or a layout flight travels its whole distance in half the time, and a scroll keeps the distances of its keyframes. A gesture keeps its own release. The delays are those of a stagger and its cap, the start of a sequence step placed by an `at` token, and the `delay` of `animateStyle`; `animateStyle` multiplies its duration too, and a scale of 0 shows its end frame at once. The entry does not apply the scale to animations or implement a motion provider or integrate the policy reader (`@udixio/motion/policy`) into a runtime.

The public motion vocabulary includes `SpringRef` and `ReducedRender`.
`MotionSpec` is the spec of a motion (spec §3.1). The domains of scroll ranges and shared keys remain unspecified, and the
stagger vocabulary is provisional. These types do not add a runtime API or
implement the defaults in the motion design specification.

### Anime.js provider easing migration

`animejsProvider` accepts the CSS `linear` keyword and valid `cubic-bezier()`
values with finite decimal coordinates and x coordinates in `[0, 1]`. Each
coordinate is limited to 15 significant decimal digits (leading zeros excluded),
nonzero underflow is rejected, and y coordinates must be in `[-1000000, 1000000]`
to keep the Anime.js polynomial finite. This is a subset of CSS numeric syntax. Unsupported
or malformed easings, including `steps()` and `linear()` stop lists, now throw
synchronously before reading styles or starting an animation. Previously they
silently animated with `linear`. Direct callers must select a supported curve
explicitly; for spring tokens, use the complete `fallback` duration and easing
pair when targeting this provider. The provider reads computed styles in the
target document's window, including for iframe targets.

### Duration and easing tokens

`defineTokens()` returns fresh `duration` (milliseconds) and `easing` (CSS
strings) tables for either scheme. `DurationToken`, `EasingToken` and
`CurveTiming` describe references, and `Timing` is the whole grammar (see [Timing](#timing)); the experimental manifest
validates them without executing them.
`resolveCurve({ duration: 'duration.medium2', easing: 'easing.standard' })`
explicitly returns the initial `{ duration: 300, easing: 'cubic-bezier(0.2, 0, 0, 1)' }`
pair; milliseconds and a CSS easing are returned as written. Invalid references, a duration that is not above 0 and
malformed records throw. It does not execute motion or apply policy, CSS overrides or scaling. These initial values are
available during SSR without browser globals; the effective client policy and
CSS overrides are not automatically resolved into JavaScript timings.

CSS consumers can apply the policy scale once, for example:

```css
transition-duration: calc(
  var(--udx-motion-duration-medium2) * var(--udx-motion-scale)
);
transition-timing-function: var(--udx-motion-easing-standard);
```

Local CSS overrides do not change the JavaScript table. The caller applies
reduced rendering, including the disappearance fade exception; a zero scale
alone does not implement static, neutral or frozen rendering. Do not pass a
zero duration to a provider; apply the appropriate reduced rendering.

The document stylesheet imports generated spring and curve stylesheets. Keep
these sibling CSS files together when serving or copying the package assets.

### Search outline transitions

Search works without importing motion CSS: its outlines use 200 ms, `cubic-bezier(0, 0, 0.2, 1)`, and scale 1. Import `@udixio/motion/motion.css` explicitly at the document level to provide `--udx-motion-duration-short4`, `--udx-motion-easing-standard-decelerate`, and `--udx-motion-scale`. The token easing differs from the historical fallback. Valid local variable overrides inherit according to CSS specificity; custom classes may also replace the transition.

System reduced motion removes the transition even without motion CSS and inside shadow roots. `html[data-motion-policy="reduce"]` removes it in ordinary DOM; this selector cannot cross a shadow boundary. In a shadow tree, document-level motion CSS supplies an inherited zero scale for that policy, unless a local override replaces it. Avoid such overrides when reduction must be enforced. Missing, `auto`, and unknown policy values follow the system preference.

### Switch motion

Switch uses the shared system and document motion policy for its thumb movement. A reduction applied during movement immediately settles the thumb at its latest target; returning to normal does not restart it. Its size transition also respects reduced motion and uses `--udx-motion-scale` when this optional stylesheet is loaded. After mount, the shared controller applies the document policy inside Shadow DOM without requiring the stylesheet. Before hydration the document attribute selector cannot cross the shadow boundary; the system preference still applies. Custom classes can override the CSS transition rule. This describes Switch only, not all components.

### Slider motion

Slider's value indicator and track/handle transitions follow the shared system
and document policy. Reduction during motion settles the latest target; normal
motion does not resume an interrupted effect. Once mounted, each slider marks
its own root, so its default transition rules work inside Shadow DOM without
`motion.css`. Before hydration, the document attribute cannot cross a shadow
boundary, although the system media query applies. `--udx-motion-scale` changes
the default transition duration, while a custom class can override the default
transition rules, including reintroducing motion. The optional core controller
`reducedMotion` callback is sampled on each visibility request and policy
notification; it cannot report changes by itself and does not update the CSS
marker. These guarantees concern Slider only.
