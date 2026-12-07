# @udixio/motion

The animation runtime of the Udixio UI components. It is framework-agnostic: it
has no React or other UI framework dependency or peer dependency. It defines
motions (named keyframes with a timing and a verb), binds them to elements with
`data-motion`, `motion()` or a component's `motion` prop, and plays them through
the Web Animations API or [animejs](https://animejs.com) (`^4.5.0`), a
dependency installed with the package and imported rather than inlined.

The package is under construction: [Current limits](#current-limits) lists what
is not done yet. The root entry exports the runtime API. Each feature a page may
not use (layout, values, sequences, gestures, text, SVG,
scopes, continuous motions, the reduced-motion policy, the active state of an autoplay) has a subpath entry that the root entry does not
bundle. Every entry, with its public exports, the presets, the verbs and the
tokens is listed in the manifest: `motionManifest` from `@udixio/motion/manifest`,
also published as `@udixio/motion/motion-manifest.json`.
The manifest and its validator are experimental. `RUNTIME_KEY`
(`Symbol.for('udixio.motion@1')`) is reserved for a future shared runtime; this
release does not register one.

## Writing a motion

A motion is a named, validated description of how an element enters, leaves or
emphasizes. Define it once, then attach it with `data-motion` in HTML or `motion()` in JavaScript.

### Define

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('card-enter', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: 'spring.default.spatial',
});
```

- The name is kebab-case; reserved names are rejected.
- `x` and `y` take a number, in px, or a number and a unit, such as `-50%` or `2rem`: a `calc()` or a `var()` is refused, with a verb or without one.
- Verbs: `appear` (enters through the keyframes; its exit is given as `presence: { exit }`),
  `emphasize` (plays the keyframes forward on each replay), `layout`
  (moves with the layout, see [Layout](#layout)), `reveal` (plays when the element
  scrolls into view, see [Reveal](#reveal)), `scrub` (follows the scroll position, see
  [Scrub](#scrub)) and `loop` (plays forever, see [Loop](#loop)).
- Keyframe fields: `opacity`, `x`, `y`, `scale`, `scaleX`, `scaleY`, `rotate`. `scale`
  scales both axes; `scaleX` and `scaleY` scale one axis each (1 by default). A frame
  cannot name `scale` with `scaleX` or `scaleY`: the validator throws a `conflict`
  error for it. `draw` and `along` are for shapes and
  paths, see [SVG](#svg).
- `timing` is optional: a spring token such as `spring.fast.spatial`, or a curve such as
  `{ duration: 'duration.medium2', easing: 'easing.standard' }`. It applies to every field. See [Timing](#timing).
- Definitions are shared page-wide. An identical redefinition returns the existing
  definition; a different spec throws.

### Timing

Every API names its timing `timing`, and every `timing` follows one grammar:

```ts
type Timing = SpringRef | { duration: DurationToken | number; easing: EasingToken | string };
```

| Form | Written | Notes |
| --- | --- | --- |
| Spring | `'spring.default.spatial'` | A spring token: `spring.{fast,default,slow}.{spatial,effects}`. The recommended path. |
| Curve, tokens | `{ duration: 'duration.medium2', easing: 'easing.standard' }` | Duration and easing tokens. The recommended path for a curve. |
| Curve, free | `{ duration: 450, easing: 'cubic-bezier(0.3, 0, 0, 1)' }` | Milliseconds above 0, and any CSS easing function; each part may be a token or free. |
| None | `'none'` | A value written at once, with no smoothing: values only. |

Each API takes the forms its nature allows, not the forms of its family:

- A scrub takes no timing: it follows the scroll.
- A loop takes a curve only: it repeats a fixed cycle.
- What follows a moving target and keeps its velocity takes a spring only: `createSpring`, a gesture's release,
  and a pointer, scroll or state value (which also takes `'none'`).
- Everything else takes both: the presence, emphasis, reveal and layout motions, `animateStyle`, `morph`, and the steps of a
  sequence.

A form an API does not take is refused by the validator (`unsupported`) in every build. `--udx-motion-scale` multiplies a
duration in milliseconds as it multiplies a token's. The CSS easing is not parsed: the browser judges it when the motion plays, and an
easing it refuses plays no motion (the element takes its end state, a loop stays at rest), with an error in development. `motion-manifest.json` states the same
grammar under `timing`, and the forms of each API under `timing.accepts`; `timingIssues(timing, forms)` from
`@udixio/motion/manifest` checks a timing against them.

### Presets

```ts
import { fade, slide, scale, draw, cascade, press, shake, reflow, rise, parallax, rotate, breathe, blink } from '@udixio/motion/presets';
```

Importing the entry defines `fade`, `slide`, `scale`, `draw` and `cascade` (appear), `press` and
`shake` (emphasize), `reflow` (layout), `rise` (reveal), `parallax` (scrub), and `rotate`,
`breathe` and `blink` (loop), usable directly in `data-motion`. `draw` draws a path or a
basic shape from nothing to its whole stroke, see [SVG](#svg). `cascade` and `rise` stagger
the elements that enter together, see [Lists](#lists) and [Reveal](#reveal). Their values are provisional.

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

### Layout

A layout motion has no keyframes. Its element moves from where it was to its new
place and size when the layout around it changes, and nothing is left inline at the end:

```ts
defineMotion('card-move', { verb: 'layout' }); // timing is optional
```

The layout engine is not in the main entry: it is asked for as soon as the first element with a layout trigger is attached, in that call. A change made while it downloads is shown with no flight; a page that cannot accept that calls `await loadLayoutEngine()` (from `@udixio/motion`) when it loads, and `@udixio/motion/layout` exports the engine's functions for advanced use. If it does not load, a layout motion is not followed, and in development a warning says so once per page; the next bind tries again once two seconds have passed since the failure.

The preset `reflow` is a layout motion:

```html
<ul>
  <li data-motion="reflow"><span>One</span></li>
  <li data-motion="reflow"><span>Two</span></li>
</ul>
```

A change inside the scope triggers the move: a class or `data-*` attribute changes on
an element of the scope, a child is added, removed or reordered, or `hidden` changes.
An element that appears or disappears does not animate itself: it has no earlier box to
move from or to.

An interrupted move restarts with the velocity it had.

The scope is the closest ancestor with `data-motion-scope`, or else the element's parent.
Only changes inside the scope are seen. An inline `style` change is not observed: after
one, call `play()` on the binding to compare the layout and move now:

```ts
import { getMotion } from '@udixio/motion';

item.style.width = '50%'; // an inline style is not observed
getMotion(item)?.play(); // compares the layout now and plays the move
```

In the frameworks, use the same name: `useMotion('reflow')` (attach its `ref`),
`udxMotion="reflow"` in Angular, or `{@attach motion('reflow')}` in Svelte. The adapters
need nothing else.

Limits:

- Elements inside a resizing element keep their natural size during the move, up to three levels deep and 24 elements. An element that contains text directly keeps its final size, and its start edge is interpolated.
- Text placed directly in the followed element, with no element around it, is stretched during the move: wrap it in an element, as in `<li data-motion="reflow"><span>One</span></li>`.
- `transform-origin` must stay at the centre, where the move scales the element.
- A move caused by something outside the scope is not animated.
- Under reduced motion, or with `--udx-motion: none`, the new layout applies at once.

### Lists

A list item names two motions in `data-motion`: a presence motion, which makes it enter
and leave, and `reflow`, which makes it follow its neighbours. The preset `cascade` is a
presence motion with `stagger: 'normal'`:

```html
<ul>
  <li data-motion="cascade reflow"><span>One</span></li>
  <li data-motion="cascade reflow"><span>Two</span></li>
</ul>
```

- `stagger` makes the elements that enter in the same task (several items added at once)
  start one step after the previous one, in visual order. The steps are `tight` (20 ms),
  `normal` (50 ms) and `loose` (100 ms), and the delay is capped at 400 ms. These are the `--udx-motion-stagger-*` tokens
  of `motion.css`. Entries and exits cascade separately, and reduced motion drops the delays. `--udx-motion-scale`
  multiplies the step and the cap, as it multiplies a duration.
- `origin` chooses where the cascade starts: `first` (the default), `last`, or `center`,
  which starts in the middle and spreads both ways.
- `exit` chooses how a leaving element moves its neighbours. The default, `in-place`, keeps
  the element where it is until its exit ends, and the neighbours move once it is gone.
  `out-of-flow` takes the element out of the flow when its exit starts, so the neighbours
  close the gap while it fades. The parent must be positioned (`position: relative`) for
  `out-of-flow`. Under reduced motion the exit is `in-place`.

`stagger`, `origin` and `exit` belong to the `appear` verb:

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('list-item', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0 },
  ],
  stagger: 'normal',
  exit: 'out-of-flow',
});
```

In the frameworks, each adapter takes several motions for one element, as a list or as
names separated by spaces, at most one per kind as in HTML. A list item that enters, leaves and
follows its neighbours names a presence and a layout:

- React: `<Presence>` around `<Motion key={item.id} as="li" name="cascade reflow">`
- Angular: `<li udxMotion="cascade reflow">`
- Svelte: `{@attach motion(['cascade', 'reflow'])} transition:presence`

### Shared element

Two elements that carry the same shared key are one thing for the eye. When one of them
appears while the other is gone, it starts from the other's last position and size and
travels to its own place. A thumbnail that opens into a detail card is the typical case:

```html
<button type="button" data-motion="reflow" data-motion-shared="shot-1">1</button>
<div data-motion="reflow" data-motion-shared="shot-1" hidden>Detail of 1</div>
```

```ts
// Open the detail in place of the thumbnail: both changes in the same task
thumbnail.hidden = true;
detail.hidden = false;
```

The key is a kebab-case name, and it applies to a layout motion. Give it in one of these ways:

- the attribute `data-motion-shared="<key>"`, on an element that has a layout motion;
- the option `shared`: of `motion(element, 'reflow', { shared: 'shot-1' })`, of React's
  `useMotion('reflow', { shared: 'shot-1' })`, of Angular's `udxMotionShared` input
  (`<div udxMotion="reflow" udxMotionShared="shot-1">`), or of the Svelte `motion`
  attachment (`{@attach motion('reflow', () => ({ shared: 'shot-1' }))}`);
- `shared` in a layout definition, which gives every element bound to it the same key.
  `defineShared` returns the name, typed, for a shared identity used in several places:

```ts
import { defineMotion, defineShared } from '@udixio/motion';

defineMotion('hero-move', { verb: 'layout', shared: defineShared('hero') });
```

The `shared` option takes precedence over the key of the definition.

Rules:

- One live element holds a key at a time. An element holds its key while it is displayed.
  When two elements with the same key are displayed, the second does not morph, and in
  development an error is reported.
- The last box of a holder is kept for 600 ms after the holder is hidden, removed or released (its binding destroyed). The
  600 ms are counted from the moment the layout engine learns that it is gone. An element
  that arrives after that starts at its own place. While it is kept, the box follows the
  element the holder sat in: when the page scrolls, or a sticky or scrolled ancestor moves,
  the box moves with it.
- During the morph the content of the element is scaled with it, and its rounded corners
  stay round.
- The morph is a layout motion: the layout engine is asked for as soon as the first element with a layout trigger is
  attached (see [Layout](#layout)). A change made while it downloads is shown with no flight; a page that cannot accept that
  calls `await loadLayoutEngine()` (from `@udixio/motion`) when it loads.

Limits:

- The two elements do not cross-fade: the arriving element moves and scales from the other's box.
- The morph does not use the View Transitions API.
- An element that is bound more than 600 ms after the other holder went away, for example an
  island that hydrates late, does not morph.

### Reveal

A reveal plays when its element scrolls into view. Until then the element waits in its
first frame, so it is not seen half-way through its entry. The preset `rise` fades in
while rising 24px:

```html
<div data-motion="rise">…</div>
```

An element counts as in view as soon as any part of it is in the top 90 % of the viewport.
An element that is in view when it is bound is left in its natural state.

Options, given in the definition with the verb `reveal`:

- `stagger` (`tight`, `normal` or `loose`), and `origin`, as for lists: elements that enter
  the view together start one step apart, in visual order. `rise` has `stagger: 'normal'`.
- `repeat`: `once` (the default) plays the reveal the first time the element enters the view,
  then stops watching it. `always` puts the element back in its first frame when it leaves
  the view, and plays it again on each entry.
- `axis`: `block` (the default) watches the vertical view, `inline` the horizontal one.
- `timing`: without it, a reveal times its fields as an appear motion does: its movement on `spring.default.spatial`, its
  opacity on `spring.default.effects`, the pieces of a split text included. A `timing` applies to every field.

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('rise-again', {
  verb: 'reveal',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  stagger: 'normal',
  repeat: 'always',
});
```

Under reduced motion a reveal shows its element at once, unless its definition sets another
`reduced` value. `play()` on the binding replays a reveal from its first frame.

### Scrub

A scrub links its keyframes to the scroll position: as the element crosses the viewport its
keyframes play forward, and scrolling back plays them backward. The preset `parallax` moves
its element from 48px below its place to 48px above it:

```html
<div data-motion="parallax">…</div>
```

Options, given in the definition with the verb `scrub`:

- `range` chooses the part of the scroll the keyframes span: `enter` (the element entering the
  viewport), `cross` (the default: its crossing of the viewport), `exit` (the element leaving it)
  or `contain` (its containment in the viewport).
- `axis`: `block` (the default) follows the vertical scroll, `inline` the horizontal one.

The keyframes are interpolated linearly across the range. Before the range the first keyframe
holds, and after it the last one. A scrub has no timing and no presence.

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('drift-in', {
  verb: 'scrub',
  keyframes: [
    { opacity: 0, y: 48 },
    { opacity: 1, y: 0 },
  ],
  range: 'enter',
});
```

`--udx-motion-scale` never changes the distances of the keyframes: `x`, `y`, `rotate`, and a scale's distance from 1 are
the keyframes' own, at any scale, so `x` at the end of the range is the keyframe value. A scrub has no duration, so the
scale does not shorten it either, and a scale of 0 stops it. It is read when the scrub starts (at bind, or when reduced
motion is turned off), not while it runs.

The scroll link is made by the browser, on a view timeline. `supportsViewTimeline()` (from
`@udixio/motion/continuous`) tells whether the browser has one: Chrome 115, Safari 26 and Firefox 159 do, and older
browsers do not. Where it has none, under reduced motion and under `--udx-motion: none`, the element keeps its stylesheet
state and nothing is written inline. Turning reduced motion on stops the scroll link, and
turning it off resumes it at the current scroll position.

### Loop

A loop plays its keyframes forever, from the moment it is bound. The scrub and the loop are the
`@udixio/motion/continuous` entry, which the main entry loads the first time one is bound: until it has
loaded, the element keeps its stylesheet state, and a pause asked meanwhile holds once the loop starts. If the entry does not load, a scrub or a loop stays in its stylesheet state, and in development a warning says so once per page; the next bind tries again once two seconds have passed since the failure. It pauses by itself while its
element is out of view or its tab is hidden, and plays again once it is in view with the tab shown. An element that an ancestor clips
with `overflow: hidden` is in view while that ancestor is, so its own motion can bring it into view. The presets `rotate` (a
full turn each second), `breathe` (swells to 104 % and back) and `blink` (one dim flash each
second) are loops:

```html
<span data-motion="rotate" class="spinner"></span>
```

WCAG 2.2.2 asks that moving, blinking or scrolling content which starts by itself, lasts more
than five seconds and runs beside other content can be paused, stopped or hidden, unless it is
essential. A loop never ends, so each loop states in its definition how it is paused:

- `pause: 'control'`: the page offers a control that pauses the loop; it stays in the DOM and
  focusable, and may be faint until hover or keyboard focus. The presets `rotate`, `breathe` and
  `blink` use it.
- `pause: 'essential'` with a `reason`: the loop is the content itself, such as an indeterminate
  progress indicator, and the page does not offer to pause it. The validator requires the
  `reason`, and refuses it on a `control` loop.

The page pauses a loop on demand:

- From script, `getMotion(element, 'loop')?.pause()` pauses the loop, and `play()` resumes it.
  `play()` clears the pause, but the loop still waits while its element is out of view.
- With the attribute `data-motion-paused`, the loop pauses while the attribute is present, and
  plays again when it is removed.
- In the frameworks, with the option `paused`: React `useMotion('rotate', { paused })`, Angular
  `<span udxMotion="rotate" [udxMotionPaused]="paused">`, and Svelte
  `{@attach motion('rotate', () => ({ paused }))}`.

Under reduced motion, or with `--udx-motion: none`, a loop does not play: the element keeps its
stylesheet state. `--udx-motion-scale` scales its duration, never the distances of its keyframes, and 0 stops it. Its `timing` is a
curve only, `{ duration, easing }`, not a spring: its duration is a token or milliseconds, as `{ duration: 3000, easing:
'easing.linear' }`. Without `timing` it runs for one second, linearly. In development, a loop that varies its opacity more
than three times a second (its duration, after the motion scale, under 333 ms) is reported once in the console: WCAG 2.3.1
(Three Flashes) forbids content that flashes more than three times a second.

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('spin', {
  verb: 'loop',
  keyframes: [{ rotate: 0 }, { rotate: 360 }],
  pause: 'control',
});
```

### Values

A value is a continuous number that CSS can use. An element names the values it uses in
`data-motion-value`, and the runtime writes each one on that element as
`--udx-motion-value-<name>`, for as long as the element is bound. Define a value once, from
`@udixio/motion/value`:

```ts
import { defineValue } from '@udixio/motion/value';

defineValue('tilt-x', { source: 'pointer', axis: 'x', range: [-8, 8], unit: 'deg' });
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
<div data-motion-value="tilt-x" style="transform: rotateY(var(--udx-motion-value-tilt-x-deg))">…</div>
<!-- defined with axis both and unit deg: -->
<div data-motion-value="tilt" style="transform: rotateX(var(--udx-motion-value-tilt-y-deg)) rotateY(var(--udx-motion-value-tilt-x-deg))">…</div>
```

In JavaScript, bind a value to an element yourself:

```ts
import { defineValue, value } from '@udixio/motion/value';

defineValue('level', { source: 'state', range: [0, 1] });
const meter = value(bar, 'level'); // bar: an HTMLElement; it writes --udx-motion-value-level on it
meter.set(0.8);                    // moves to 0.8, clamped to the range
meter.subscribe(number => console.log(number)); // each frame; returns the unsubscribe function
meter.subscribe(number => save(number), { perFrame: false }); // at rest, and at each change of target
meter.destroy();                   // stops writing and removes the variable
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

defineValue('visitors', { source: 'state', format: 'integer', range: [0, 100000] });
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
visitors.set(13480);                         // counts up to 13,480 when it is in view
```

### Sequences

A sequence plays the children of one root in steps, with one handle for the whole
choreography. Define it from `@udixio/motion/sequence`:

```ts
import { defineSequence } from '@udixio/motion/sequence';

defineSequence('intro', {
  verb: 'reveal',
  steps: {
    title: { keyframes: [{ opacity: 0, y: 24 }, { opacity: 1, y: 0 }] },
    subtitle: { keyframes: [{ opacity: 0 }, { opacity: 1 }], at: '+=normal' },
    actions: { keyframes: [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], stagger: 'tight' },
  },
});
```

- `verb`: `appear` (the default) plays when the root is bound while inserted, or on `play()`.
  `reveal` plays when the root enters the view, and waits in the first frames of its steps until then.
- `steps`: each named step has `keyframes` (non-empty, as for an appear motion) and, optionally,
  `timing`, `reduced`, `stagger` and `origin`, which mean what they mean for an appear motion.
  The elements of a step are the children that carry `data-motion-step="<name>"`; the elements
  of a step with `stagger` cascade in visual order.
- `at` places a step on the timeline:
  - without `at`, the step starts when everything before it has ended;
  - `at: '<step>'` starts it with an earlier step;
  - `at: '+=tight'`, `'+=normal'` or `'+=loose'` starts it that long after the previous step
    starts: the `--udx-motion-stagger-*` tokens, 20, 50 and 100 ms by default, multiplied by `--udx-motion-scale` as the
    durations are.

In HTML, the root names the sequence in `data-motion`, as it names a motion:

```html
<div data-motion="intro">
  <h3 data-motion-step="title">…</h3>
  <p data-motion-step="subtitle">…</p>
  <button type="button" data-motion-step="actions">…</button>
  <button type="button" data-motion-step="actions">…</button>
</div>
```

In JavaScript, bind it to a root, and play it when you want:

```ts
import { sequence } from '@udixio/motion/sequence';

const binding = sequence(panel, 'intro', { settled: true }); // bound: no entry yet
const handle = binding.play();                              // plays the steps from the start
await handle.finished;                                      // 'finished' or 'cancelled'
```

`binding.handle` is the handle of the latest play. `getSequence(root)` returns the binding of a
root, and `destroy()` releases the inline styles. In the frameworks: `useMotionSequence` (React),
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
meets a `data-motion-gesture`, and `loadGestures()`, exported from `@udixio/motion`, loads it ahead of time.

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
`<Motion>` and `useMotionGesture`, `[udxMotionRestoreFocus]` and the `restoreFocus` option of `motionGesture`. The move is
`moveFocusTo(element)`, exported from `@udixio/motion`, which an exit's `restoreFocus` uses too.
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
binding.type;                              // 'drag', 'swipe' or 'reorder'
binding.offset;                            // { x, y }, in px: where the element is held
binding.reset();                           // back to its place, with the release spring, and visible again
getGesture(card);                          // the binding of the element, if any
binding.destroy();                         // gives back what the gesture set on the element
```

In the frameworks: `useMotionGesture` (React), `[udxMotionGesture]` (Angular), with its `udxDragEnd`,
`udxSwipe` and `udxReorder` outputs, and the `motionGesture` attachment (Svelte).

The spring that steps a gesture is public: `stepSpring(state, target, dt, params)` advances a `SpringState` (`{ x, v }`, a position and a velocity) towards `target` by `dt` seconds, in place, with the damping and stiffness of a `SpringParams`. A spring keeps its velocity when its target moves. Both come from the gesture entry:

```ts
import { stepSpring, type SpringState } from '@udixio/motion/gesture';
```

### Text

A definition with `split` cuts the text of its element into pieces, and plays its keyframes on the pieces in a
cascade, in the order of the text. `split` is `words`, `chars` (the letters, as graphemes) or `lines`, and it applies
to `appear` and `reveal`. Without a `stagger` the pieces cascade `tight`, and `origin` applies to them. The
step and the cap of that cascade are multiplied by `--udx-motion-scale`, as the durations are:

```ts
import { defineMotion } from '@udixio/motion';

defineMotion('headline', {
  verb: 'reveal',
  split: 'words',
  keyframes: [{ opacity: 0, y: 12 }, { opacity: 1, y: 0 }],
});
```

In HTML, the element names the motion as any other: `<h2 data-motion="headline">…</h2>`.

The original nodes move into a visually hidden copy, which keeps their semantics (`em`, `strong`, `abbr`), and the
cut copy that the eye sees is `aria-hidden="true"`: a screen reader reads the text once, as written. A change of the
text is cut again. An element that holds an interactive descendant (`a[href]`, `button`, `input`, `select`,
`textarea`, `[tabindex]`, `[contenteditable]`) is not split: it plays whole, and a development warning says why.
`lines` groups the words by their position, and a resize rebuilds the lines once the motion in progress has ended.

Under reduced motion, or with `--udx-motion: none`, the text is not split: the element plays whole, with the reduced
rule of its verb.

The split lives in `@udixio/motion/text`, which the main entry loads the first time a split definition is bound.
`loadText()`, exported from `@udixio/motion`, loads it ahead of time. `splitText(element, { by })` cuts an element by
hand and returns `undefined` when it has no text or an interactive descendant; `getSplit(element)` returns its split,
and `revert()` puts the original nodes back in place. Both come from `@udixio/motion/text`. If the text module does not load, a split motion plays its element whole, and in development a warning says so once per page; the next bind tries again once two seconds have passed since the failure.

### SVG

A motion binds on an SVG element as it does on an HTML one, with three exceptions: a layout motion is refused there,
since it needs a box; a split plays the element whole, since its text is not cut; and values, sequences and gestures
bind to HTML elements only. Two visual fields are for shapes and paths:

- `draw`, from 0 to 1, draws a path or a basic shape from nothing to its whole stroke. It sets `pathLength` to 1 and
  the dash of the stroke. A finished draw at 1 gives both back to the author at rest, and a binding gives them back when
  it is destroyed. Two motions that draw one shape share its `pathLength`: it stays 1 while either draws, and the dash
  of the last one written stays. The `draw` preset is an `appear` from nothing to the whole stroke. Another element
  keeps its stroke, with a development warning.
- `along`, from 0 to 1, moves an element along the `offset-path` its CSS gives it, by writing `offset-distance`.

Under reduced motion an entry or an exit with `draw` sets its stroke at once and fades only the opacity, and an `along`
moves at once and fades in place.

```ts
import { defineMotion } from '@udixio/motion';
import { morph } from '@udixio/motion/svg';

// Along: the element travels from the start of its offset path to its end
defineMotion('travel', { verb: 'appear', keyframes: [{ along: 0 }, { along: 1 }] });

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

### HTML

`data-motion` takes names separated by spaces, at most one per kind: a presence motion
(it enters and leaves), an emphasis, a layout motion, a view motion (`reveal` or `scrub`)
and a loop. Of two names of one kind, the first listed is bound, whatever the order in which
they are defined; the other is ignored, and `connectMotion({ development: true })` reports it
once per element and reason: several names left out for the same reason make one report, which names the first, and a
name left out for another reason makes its own. To combine two effects, define one motion whose keyframes do both.

```html
<section data-motion="slide">Enters when inserted</section>
<button type="button" data-motion="press">Save</button>
```

A list item that enters and leaves with `cascade`, and follows its neighbours with `reflow`:

```html
<li data-motion="cascade reflow">…</li>
```

```ts
import { connectMotion } from '@udixio/motion';
import '@udixio/motion/presets';

// Once per page. Returns a function that disconnects and destroys the bindings.
const disconnect = connectMotion();

// Later, to apply the press emphasis:
document.querySelector('button')!.dataset.motionState = 'pressed';
```

`connectMotion()` binds the `data-motion` elements under `document` and keeps them in step with the DOM:

- An inserted element plays its entry, unless it is inserted with `hidden`.
- Setting `hidden` plays the exit. The attribute stays, and the element remains displayed
  and `inert` until the exit ends. With focus inside the element, `data-motion-restore-focus="<selector>"`
  names where focus goes: the exit moves it to the element the selector matches, outside the element, before
  `inert` is set (WCAG 2.4.3). Without a match, `inert` waits until focus leaves the element or the exit ends.
- Removing `hidden` plays the entry.
- A `data-motion-state` change calls `play()` without a kind: of the names listed in `data-motion`, the first bound
  motion that is not a presence plays (an emphasis replays, a reveal replays from its first frame, a layout compares and
  moves, a loop resumes). So `data-motion="fade reflow"` moves when `data-motion-state` changes with an inline style.
  A change that finds only a presence, or nothing, while a listed name is not defined yet plays once that name is defined.
- Adding or removing `data-motion-paused` pauses or resumes a `loop`.
- An element present at connect plays no entry. A `reveal` waits in its first frame while it is
  out of view, and a `loop` or a `scrub` starts at once. An element removed from the root is destroyed.
- An unknown name leaves the element untouched. With `connectMotion({ development: true })`
  an error names the missing motion, and the element is bound once that name is defined.

### JavaScript

```ts
import { motion } from '@udixio/motion';
import '@udixio/motion/presets';

const binding = motion(panel, 'slide', { settled: true });
console.log(await binding.setPresent(false)); // 'finished' or 'cancelled'
```

`motion(element, source, options)` accepts a defined name, a `MotionRef` or a raw spec,
and returns a `MotionBinding` (`setPresent`, `play`, `pause`, `destroy`, and `present` and `handle` getters):

- `present` (default `true`) is the initial presence; `settled` skips the entry of a present element.
- `setPresent(present)` runs the exit or entry and resolves to `'finished'` or `'cancelled'`.
  It never rejects; on any failure the element is left in its destination state.
- `play()` replays an `emphasize` motion or a `reveal` from its first frame, compares a `layout` and moves it now, or
  resumes a `loop`, and returns the handle of what plays. A `scrub` follows the scroll and a presence (`appear`)
  is shown or hidden with `setPresent`: their `play()` plays nothing and returns `undefined`, reported once
  per element in development. `pause()` applies to a `loop` only, and `setPresent` applies to `appear` only.
- `playListed(motions, kind?)` plays a list of motions, as `motionsWhenDefined()` returns it: with a kind, the binding of
  that kind; without one, the first listed motion that is bound and not a presence, else the presence
  (`listedTarget(bindings, kind?)`). When nothing bound matches while a listed name is not defined yet, the play waits
  and plays once that motion is defined (once, however often it was asked); `pending` on each motion says whether it
  still waits for its name. It is the `play(kind?)` of the framework adapters, and their `state` calls it without a kind.
- `destroy()` cancels the motion and releases its inline state. A destroyed binding is inert:
  `setPresent` resolves `'finished'` at once, `play()` returns a finished handle (still `undefined` for a presence or a
  scrub) and `pause()` does nothing, and the element is not touched.
- An element carries one binding of each kind. `motion()` with a motion of a kind the element
  already holds replaces it: the old binding is destroyed, and the bindings of the other kinds are kept.
- `getMotion(element, kind?)` returns the binding of a kind (`'presence'`, `'emphasis'`, `'layout'`, `'view'` for a reveal or a scrub, or `'loop'`).
  Without a kind it returns what `play()` without a kind plays: the first listed motion that is not a presence, else the
  presence. `getMotions(element)` returns all of them in the order they are listed (a list of names keeps its order
  whatever the order of definition, which `orderMotions()` restores; motions bound one by one keep the order of the calls).

A list is not a series of `motion()` calls. `motionsWhenDefined(element, sources, options)` binds a list as
`connectMotion()` binds the names of `data-motion`, and the framework adapters bind theirs with it: each source is
bound now, or once its name is defined (as `motionWhenDefined()` does for one), and of the sources of a kind the first
listed is bound, whatever the order in which the names are defined. The others have no `binding`, their calls do nothing,
and `development: true` reports them once per element and reason: the sources left out for the same reason make one
report, which names the first, and a source left out for another reason makes its own. It returns one motion per source,
in order.

`setPresentByHidden(element, present, motions)` is the rule of `connectMotion()` for an element that stays in the DOM:
`false` sets `hidden` and plays the exit of `motions` (bindings of `motion()`, or motions of `motionWhenDefined()`), the
element staying displayed, by its own display held inline, until the exit has finished; `true` removes `hidden` and plays
the entry. The layout motions around the element are told each time. It resolves to `'finished'` or `'cancelled'`;
`releaseHiddenHold(element)` gives back the held display at once. The framework adapters follow it for `present`.

Values and sequences have entries of their own, which the main entry does not hold:
`defineValue`, `value` and `getValue` come from `@udixio/motion/value`, and `defineSequence`,
`sequence` and `getSequence` from `@udixio/motion/sequence`. The scanner of `connectMotion()`
loads the values module the first time a page meets a `data-motion-value`, and the sequences
module when a `data-motion` names a sequence. `loadValues()` and `loadSequences()`, exported from
`@udixio/motion`, load them ahead of time, as `loadLayoutEngine()` does for layout.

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
  see [Development](#development). `connectMotion({ development: true })` still reports the runtime messages.

### Frameworks

Each framework adapter binds a motion to its element and forwards presence and
emphasis to the binding. The adapters hold no animation: the motion is still
defined and timed by `@udixio/motion`. They live in `@udixio/ui-react` (the `Motion` and
`Presence` components, and `useMotion`), `@udixio/ui-angular` (the `Motion` directive, `udxMotion`)
and `@udixio/ui-svelte` (the `motion` attachment and the `presence` transition).

React, with the `Motion` component. `as` is the element to render (a `div` by default), and its props are
the props of that element:

```tsx
import { Motion, Presence } from '@udixio/ui-react';

function Sheet({ open }: { open: boolean }) {
  return (
    <Presence>
      {open && <Motion key="sheet" name="slide">…</Motion>}
    </Presence>
  );
}
```

`Presence` keeps a child that leaves rendered until its exit has played, then removes it. A list exits item by item:

```tsx
<ul>
  <Presence>
    {items.map((item) => (
      <Motion key={item.id} as="li" name="cascade reflow">{item.text}</Motion>
    ))}
  </Presence>
</ul>
```

Navigation and content (menus, tab panels, accordions) stay in the DOM, so that their links and text are in the server
HTML: give them `present`. `<Motion as="ul" name="fade" present={open}>` is rendered `hidden` while absent, from the server
HTML on; when `present` turns false it stays displayed while its exit plays, then `hidden` hides it; when it turns true,
`hidden` goes and the entry plays, as for an HTML element with `hidden` and `data-motion`. Transient UI (toasts, dialogs,
list items) is rendered conditionally in a `Presence`. With `useMotion`, render the element always with
`hidden={!open}` for the same behaviour, or render it while `mounted` to remove it once its exit has played. `name` is
optional: `<Motion gesture="drag-card">` binds a gesture alone. A `gesture` binds to the same element, and its events
reach `onMotionSwipe`, `onMotionReorder` and `onMotionDragEnd`. The gesture events, by framework:

| Event | `<Motion>` (React) | `useMotionGesture` (React) | Angular | Svelte |
| --- | --- | --- | --- | --- |
| Drag released | `onMotionDragEnd` | `onDragEnd` | `udxDragEnd` | `onDragEnd` |
| Swipe | `onMotionSwipe` | `onSwipe` | `udxSwipe` | `onSwipe` |
| Reorder step | `onMotionReorder` | `onReorder` | `udxReorder` | `onReorder` |
 Each change of
`state` calls `play()` without a kind: the first listed motion that is not a presence plays, so
`<Motion name="reflow" state={wide} style={{ width: wide ? 480 : 240 }}>` moves once the new width is applied. For a replay
from a control, `motionRef` gives the controls of the element's motions, `{ play(kind?), getBinding(kind?) }` (`MotionControls`,
what `useMotion` returns besides `ref` and `mounted`), while `ref` stays the element: `play()` plays the first listed motion
that is not a presence, `play('layout')` the binding of a kind, and both return its handle. A step of a sequence takes `step`:
`<Motion as="h3" step="title">` in the root that `useMotionSequence('intro')` binds, whose `play()` returns the handle of the
whole choreography. An element that a `Presence` or `useMotion` (with `mounted`) manages is rendered while it is present or
leaving, so do not unmount it yourself.

Angular:

```html
@if (open()) {
  <div udxMotion="slide">…</div>
}
```

Add `Motion` to the component's `imports`. Angular keeps the element until its exit
has played, then removes it. Bind `[udxMotionState]` to the value that changes: each change calls `play()` without a kind, as
in React. For a replay from a control, export the directive, `<div udxMotion="press" #m="udxMotion">`, and call `m.play()` or
`m.play('layout')`. The steps of a sequence keep `data-motion-step`.
Navigation and content stay in the DOM with `[udxMotionPresent]`: `<ul udxMotion="fade" [udxMotionPresent]="open()">`
is `hidden` while absent, in the server HTML too, and is hidden once its exit has played and shown again with its entry.

Svelte, on an element of an `{#if}` block:

```svelte
<script lang="ts">
  import { motion, presence } from '@udixio/ui-svelte';
</script>

{#if open}<div {@attach motion('slide')} transition:presence>…</div>{/if}
```

`presence` keeps the element until its exit has played. Pass `state` in the options:
`{@attach motion('press', () => ({ state: count }))}`; each change calls `play()` without a kind, as in React. For a replay from
a control, take the element with `bind:this` and call `getMotion(element, kind)?.play()`. The steps of a sequence keep
`data-motion-step`. Navigation and content stay in the DOM with
`present`: `<ul hidden={!open} {@attach motion('fade', () => ({ present: open }))}>` is hidden once its exit has played
and shown again with its entry. The server runs no attachment, so `hidden={!open}` is what hides it in the server HTML.

In development the adapters bind with `development: true` (`isMotionDevelopment()`, the test of the core's own checks), so a
misspelt name, an invalid spec or an exit that holds focus is reported on the console in every framework, as
`connectMotion({ development: true })` reports it in HTML.

Hydrated server content: React treats it as already in place, so it plays no entry. An element already marked
`data-motion-presence="present"` (the Angular server render marks its present elements) is bound settled by the core binding,
whatever the framework, so no entry replays on hydration; a `motion()` call on it does the same. `settled: false` asks for
the entry anyway; `udxMotionSettled` in Angular and `settled: true` in the options of the Svelte `motion` attachment
settle an element that is not marked. The Svelte attachment settles the content the page had before it, so server content plays no entry; an element that a script inserts plays its entry.

An element declared with no box gives its motion to its box, `motionBox(element)`: its direct child marked
`data-motion-box`, else its first element child, by the same rule again. That is how a component takes a motion with no
wrapper box. An element is declared with no box by one of three signals, all read without the computed style
(`hasNoBox(element)`):

- its own style says `display: contents` (`style="display: contents"`);
- the binding says so: `motion(element, 'fade', { boxless: true })` (and `gesture(element, name, { boxless: true })`), what an
  adapter passes for a host it knows;
- it carries `data-motion-box="child"`: the wrapper React's `<Motion as={Button}>` renders, every Udixio Angular component's
  host, HTML and third-party wrappers.

`data-motion-box` is one vocabulary: `"child"` on an element says "my box is a child"; on a child of an element with no box,
the attribute (empty or any other value) says "this is the box"; `"none"` says "I have no box to give" (see below).
The marker is read only on a direct child of an element with no box. An element that is `display: contents` by a stylesheet
only is not declared: its motion stays on it, and development reports it once ("has no box (display: contents): declare it so
its motion goes to its box"). Development also reports, once, an element with no box and several element children, none
marked ("several children: mark the box with data-motion-box"). The binding is found from the element and from its box
(`getMotion`), and a list (`motionsWhenDefined`, the adapters, `data-motion`) follows a new box rendered in place of the old
one (a Button that becomes a link), settled. A gesture follows its box too, in the same binding, at once: a pointer that holds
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
`contents` (`setPresentByHidden`, the adapters' `present`, `hidden` on a `data-motion` element) ends with `display: none`
held inline in place of its own display, and showing it gives its display back. Before any script runs, only the stylesheet
can hide it: give a host that the server renders absent its `display: contents` with a rule that yields to `[hidden]`, as
the Udixio Angular hosts do (the class `[&:not([hidden])]:contents`) and as `<Motion as={Component}>` does (its wrapper has
no `display: contents` while it is absent):

```html
<div data-motion="fade" data-motion-box="child" class="[&:not([hidden])]:contents" hidden>
  <article class="card">…</article>
</div>
```

### A component's own animations: reserved kinds

An element carries one motion of each kind, and a component that animates its own element holds that kind there, through the
same slot: `reserveMotion(element, kinds, owner)` (from `@udixio/motion` or `@udixio/motion/animate`). A motion of a reserved
kind bound on the element, or on a host declared with no box whose box it is, is ignored: `motion()` returns an inert binding,
the adapters and `data-motion` bind nothing, and development names the owner once per element and reason (the motions left out for
one reason make one line: `"pop" ignored: Snackbar already holds a presence on this element`). A motion of that kind bound before the reservation is destroyed, with the same
report. `getMotion`, `getMotions` and `inspect` show the slot: a binding whose `owner` is the component and whose `verb` is
null (`state: 'reserved'` in `inspect`). Its calls do nothing, and neither its `destroy()` nor `revert()` frees it: only the
release that `reserveMotion` returns does.

A component reserves what it animates itself: `presence` for an element it shows and hides, `emphasis` for a feedback it plays
on interaction, `layout` for a size it animates. The other kinds stay free: an emphasis on a Snackbar plays.

```ts
import { animateStyle, reserveMotion } from '@udixio/motion/animate';

// A third-party toast that fades its own panel in and out.
const release = reserveMotion(panel, 'presence', 'Toast');
animateStyle(panel, { opacity: 1 }, { timing: 'spring.fast.effects' });
// When the toast is destroyed:
release();
```

The Udixio components reserve, in their shared controllers: Menu (presence of its surface), Snackbar (presence), SideSheet,
Tooltip and Search results (presence and layout), TabPanel (presence), DatePicker (emphasis of its month grid), FabMenu
(presence of its panel and actions, layout of its trigger) and NavigationRail (layout). Their own `motion` prop times them.

**Two kinds on one property.** A reserved kind leaves the other kinds free, so a component and a motion of another kind can
animate the same property of one element at once (a Snackbar fading in while a `pulse` emphasis plays on its opacity).
While both run, the one that started last is seen. Development reports it once per element: `opacity is animated by two
sources: Snackbar and "pulse"`. Production does no check.

**No box to give.** `data-motion-box="none"` on an element says it has no box to give: a component whose surface is in a
portal or the top layer (a Tooltip, a modal SideSheet, an AnchorPositioner, a ContextMenu). A motion bound there binds nothing,
and development says so, pointing to the component's own `motion` prop. Without it, the motion would move the component's
anchor or nothing at all. React's `<Motion as={X}>` renders its wrapper with it when the component declares
`X[MOTION_BOX] = 'none'` (`MOTION_BOX` is `Symbol.for('udixio.motion.box')`, so `<Motion>` reads it without importing the
component), or a function of its props: Tooltip, AnchorPositioner, ContextMenu, and SideSheet when it is modal. In Angular,
the hosts of `udx-anchor-positioner`, `udx-context-menu` and a modal `udx-side-sheet` carry it (a tooltip is a directive on
the author's own element). In Svelte, the attachment reaches the component's root: a ContextMenu's root carries it, while a
SideSheet and an AnchorPositioner take the attachment on their own surface, which is their box even in a portal.

### Presence state

The runtime writes `data-motion-presence="entering" | "present" | "exiting"` on each element bound
to a presence motion; authors should not set it. Style it with Tailwind variants, for example
`data-[motion-presence=exiting]:pointer-events-none`.

**At rest.** When a presence, emphasis or reveal motion ends, the fields that rest at their neutral
value leave the element's inline style, and the stylesheet supplies them: `opacity` 1, `x` and `y` 0,
`scale` 1, `rotate` 0, and `draw` 1 for a shape. So `hover:scale-105` and an author class such as
`scale-[1.05]` apply at rest. A value that is not neutral stays inline: the opacity 0 of an exit until
`hidden` takes over, or the first frame of a reveal that is still out of view. A cancelled motion
releases nothing, so the next motion carries from where it stopped. Under reduced motion, or with
`--udx-motion: none`, the destination is released at once.

**Focus (WCAG 2.4.3).** An exit sets `inert` on the element, and the browser then drops focus that was
inside it. When the exit starts with focus inside, pass `restoreFocus`: the element, or a function that
gives it when the exit starts (`motion(panel, 'fade', { restoreFocus: () => opener })`). Focus moves there
before `inert` is set; a target that cannot take focus gets `tabindex="-1"` for that move, and it is taken
back when focus leaves the target. Without a target, the element stays focusable until focus leaves it or
the exit ends, and development logs a warning once per element. The adapters take the same name:
`useMotion(source, { restoreFocus })`, `udxMotionRestoreFocus` and `motion(source, () => ({ restoreFocus }))`.
In HTML, `data-motion-restore-focus="<selector>"` is the same option: the selector is looked up in the document when the
exit starts, and an invalid selector or a match inside the element gives no target.
Focus outside the element is not moved, and the exit sets `inert` at once.

### The new model (preview)

`attach(element, triggers)` binds the triggers of one element and returns an `Attachment`, with `update()`, `setPresent()`, `play()`, `binding(trigger)` and `detach()`. `getBinding(element, trigger)` reads a binding back. The built-in triggers are `presence`, `hover`, `press` and `scroll`; `defineTrigger` adds others:

| Trigger    | Contract | Level | Default reduced form |
| ---------- | -------- | ----- | -------------------- |
| `presence` | event    | 9     | `fade`               |
| `hover`    | state    | 5     | `end`                |
| `press`    | state    | 7     | `end`                |
| `scroll`   | driver   | 3     | `none`               |

A defined event is at level 8, a defined state at level 4 and a defined driver at level 3, with the default reduced forms `none`, `end` and `none`. A play that you start with `Attachment.play()` is an event of level 8. On each channel, the claim of the highest level is the one shown; at one level, the one that started later.

A driver with no timeline, such as `pointer`, drives nothing until its trigger sets a first progress: before the first move, the element keeps its own style and has no animation. A measured scroll sets its progress when it attaches, so it shows its frame from the start.

A held state and a kept frame are animations that stay on the element: one per property, until the state stops, the frame is replaced or the element is detached. While a property is held, an inline style the page writes on it is not seen: change it with a motion, or let the state stop first. In Firefox, a rest that the stylesheet changes while a motion returns to it (a class, a breakpoint, a `:hover` rule) is followed two frames later than in the other browsers.

A held state is played by a spring, and an interrupted hover or press keeps its velocity on `translate` and `scale`, and on `rotate` and `opacity` when the state arrives. A return to rest of `rotate` or `opacity` starts again from rest velocity, as does a motion with a curve timing or with a property outside these four; `setStateTween(null)`, from `@udixio/motion/engine`, plays every state with the easing of its spring, with no velocity kept. `@udixio/motion/states` exports the spring and what it reads and samples: `springStateTween`, `SPRING_PROPERTIES`, `SPRING_TOLERANCES`, `readSpringValue`, `springEndsOf`, `startVelocities`, `sampleSpring`, `springSampleCount` with `SAMPLES_PER_SECOND`, `MIN_SAMPLED_SCALE`, `MIN_SAMPLES` and `MAX_SAMPLED_SCALE`, and `springOffset`, `springVelocity` and `springSettleTime`.

While an element is moved by a layout, a state that changes moves with it, on the layout's spring; its own timing applies again once the move has ended.

The engine is part of the main entry: `attach` binds in its call. The scanner of `connectMotion()` loads the attributes entry, `@udixio/motion/attributes`, the first time it meets a `data-motion-<trigger>` attribute. A trigger whose value is `undefined` or `null` binds nothing, as if it were left out, and development does not report it.

The split of `translate` and `scale` into their axes is an entry of its own, `@udixio/motion/axis-split`: a page loads it when two motions may write the two axes of one property, and it never waits for it. Until it lands, two motions on the two axes of one property cover each other, as motions on one property do: the higher one shows, and the lower one waits where it is and goes on with no jump when the entry lands, and in development a failed load is reported once per page, the next motion asking again once two seconds have passed since the failure. A single motion that times its two axes apart and is already running when the entry lands plays unsplit for its whole run. A page or a component that must not show that wait imports `@udixio/motion/axis-split` from its first frame.

The four readings (HTML, React, Angular and Svelte) are on the documentation site. The model is recorded in `docs/superpowers/specs/2026-11-28-motion-step3-slice-design.md` of the repository.

#### The attributes of the triggers

The markup gives each trigger an attribute: `data-motion-<trigger>` holds the motion, and `data-motion-<trigger>-<option>` gives an option. A flag is `true` when it is given bare. An option that cannot be read is reported in development, and its default applies. The scanner of `connectMotion()` attaches, updates or detaches each element as its attributes change; the rule for app states is that an element writes them with `data-motion-state`, even when it is empty, and its `data-motion-state-<name>` attributes name their motions.

| Attribute                                              | Gives                                                                                                               |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `data-motion-presence`                                 | the motion of the entry, played when the element is shown                                                           |
| `data-motion-presence-exit`                            | the motion of the exit, or `none`                                                                                   |
| `data-motion-presence-enter-on-attach`                 | `true` or `false`: whether attaching a present element plays its entry (`true` by default)                          |
| `data-motion-restore-focus`                            | a selector: where focus goes when the element exits with focus inside it                                            |
| `data-motion-hover`                                    | the motion held while the pointer is over the element                                                               |
| `data-motion-hover-hold`                               | `true` or `false`: `false` plays the motion once for each hover, and holds nothing                                  |
| `data-motion-press`                                    | the motion held while the element is pressed                                                                        |
| `data-motion-press-hold`                               | `true` or `false`, as for `data-motion-hover-hold`                                                                  |
| `data-motion-focus`                                    | the motion held while the element has keyboard focus                                                                |
| `data-motion-focus-within`                             | bare or `true`: focus inside the element counts, not only focus on the element                                      |
| `data-motion-focus-hold`                               | `true` or `false`, as for `data-motion-hover-hold`                                                                  |
| `data-motion-scroll`                                   | the motion driven by the scroll over the element                                                                    |
| `data-motion-scroll-range`                             | a view range by name (`cover`, `contain`, `entry`, `exit`), or two offsets: `entry 0%, cover 50%`                   |
| `data-motion-scroll-axis`                              | `block` or `inline`: the axis the scroll runs along                                                                 |
| `data-motion-scroll-track`                             | `element` or `container`: whether the progress reads the element's view or its container's scroll                   |
| `data-motion-scroll-container`                         | a selector: the scroller the progress reads                                                                         |
| `data-motion-change`                                   | the motion played each time the value of `data-motion-change-watch` changes                                         |
| `data-motion-change-watch`                             | the value watched: a change plays it, and updates the trigger without attaching it again                            |
| `data-motion-change-interrupt`                         | `restart` or `carry`: how a play that starts during another goes on                                                 |
| `data-motion-change-at-end`                            | `release` or `keep`: what the play leaves when it ends                                                              |
| `data-motion-in-view`                                  | the motion played when the element enters the view                                                                  |
| `data-motion-in-view-once`                             | `true` or `false`: `false` plays at each entry, not only the first                                                  |
| `data-motion-in-view-root`                             | a selector: the element the view is read in, the viewport by default                                                |
| `data-motion-in-view-margin`                           | the margin around the root, as `IntersectionObserver` takes it, for example `-20%`                                  |
| `data-motion-in-view-amount`                           | a number from 0 to 1: the part of the element that must be in view; out of range, it is clamped to the nearer end   |
| `data-motion-in-view-axis`                             | `block` or `inline`: the axis the view is read along                                                                |
| `data-motion-in-view-play-when-visible`                | bare or `true`: in view when attached, it plays too; `false`: it rests; with `once` false it plays on each entry    |
| `data-motion-in-view-at-end`                           | `release` or `keep`, as for `data-motion-change-at-end`                                                             |
| `data-motion-pointer`                                  | the motion driven by the place of the pointer over the area                                                         |
| `data-motion-pointer-area`                             | a selector, or the word `window`: the area the pointer moves over, the element by default                           |
| `data-motion-pointer-axis`                             | `x` or `y`: the axis the place of the pointer is read along                                                         |
| `data-motion-loop`                                     | the motion that repeats while the loop runs; a loop needs `data-motion-loop-paused` or `data-motion-loop-essential` |
| `data-motion-loop-paused`                              | `true` or `false`: a live flag that holds the loop while it is `true` (WCAG 2.2.2)                                  |
| `data-motion-loop-essential`                           | the reason the loop cannot be paused (WCAG 2.2.2), used when `data-motion-loop-paused` is absent                    |
| `data-motion-layout`                                   | bare or `true`: the flight of the element when its box moves                                                        |
| `data-motion-layout-watch`                             | a value whose change re-plans the flight: a live option                                                             |
| `data-motion-layout-timing`                            | a spring of the manifest, for example `spring.slow.spatial`                                                         |
| `data-motion-layout-interrupt`                         | `carry` or `restart`: how a flight that starts during another goes on                                               |
| `data-motion-state`                                    | the names of the app states held, as words; the element carries it even when empty                                  |
| `data-motion-state-<name>`                             | the motion of the app state `<name>`, played while the state is held                                                |
| `data-motion-stagger`                                  | `tight`, `normal` or `loose`: the step of the cascade among the elements that start together                        |
| `data-motion-stagger-origin`                           | `first`, `last` or `center`: the element the cascade starts from, in visual order                                   |
| `data-motion-split`                                    | `chars`, `words` or `lines`: the pieces the event plays go to                                                       |
| `data-motion-shared`                                   | a kebab-case key: the name the element's layout is shared under                                                     |
| `data-motion-<name>` and `data-motion-<name>-<option>` | a defined trigger, by its motion, and each option it declares                                                       |

### A motion, complete

Beyond `keyframes`, `timing` and `reduced`, a definition takes the keys of the complete spec. Each one is checked in every
build by the same validator. A definition that breaks one throws, `Invalid motion spec "<name>": <issues>`; an inline spec that
breaks one is unread: it plays nothing, in every build, and development reports it once per element.

- `timingBy` gives a timing to some keys of the keyframes. `translate` names `x` and `y`, `scale` names `scaleX` and
  `scaleY`, and when `scale` and `scaleX` are both given the narrower one wins. A key that no keyframe writes is refused, and
  two keys that name the same channels are refused, on each of them.
- `iterations` is a whole number above 0 (`Infinity` only for a loop), and `alternate` is a boolean. A play ends on a keyframe,
  never between two: `endFrameOf(frames, { iterations, alternate })`, exported from the main entry, gives the keyframe it ends
  on, as written.
- `offset` on a keyframe must not be lower than the one before it; two equal offsets are a cut.
- `easing` on a keyframe applies to the interval that follows it. It needs a curve `timing`, and every `timingBy` entry must be a
  curve too. An `easing.*` token gives its CSS value; anything else is read as a CSS easing.
- `delay` says when the entry starts. An exit does not wait for it: an exit written apart keeps its own `delay`.
- A free spring is a timing given as `{ stiffness, dampingRatio }`. It plays as a sampled `linear()` easing, and it is accepted when
  it settles within 5 s, with a damping ratio of at least 0.2 and a stiffness of at most 100 000. `springEasing` and
  `cssTiming`, called by name, throw a `RangeError` outside these bounds.

### Two axes, and what a kept frame costs

`translate` and `scale` each have two channels, one per axis, and two motions on the two axes of one property (an entry on `x`
and a hover on `y`) run side by side, as described in [The new model](#the-new-model-preview-html-and-react). A kept frame of
`translate`, `scale`, `rotate` or `opacity` keeps its element on a compositor layer of its own in Chromium until the frame is
removed, by a `null` or an `auto` size on its channel. While two motions share `translate` or `scale`, that property is animated
on the main thread. A hold is not free, and no sentence of this documentation says it is.

### animateStyle

`animateStyle(element, what, options)`, from `@udixio/motion/animate`, plays keyframes on one element as a manual play: an event of
level 8, owned by the component that reserves the element and otherwise by `animateStyle`. Among events the last one started holds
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

### Turning motion off, or reducing it

- `--udx-motion: none` on an element or an ancestor applies the end state without
  animating. Tailwind: `md:motion-none`.
- Under reduced motion (`prefers-reduced-motion: reduce`, or `<html data-motion-policy="reduce">`),
  entries and exits become a short opacity fade. An emphasis is not animated: it
  applies its end frame.
- Under reduced motion a reveal shows its element at once, a scrub stays still and a loop
  does not play.
- Under reduced motion, or with `--udx-motion: none` on the element, a gesture's release is written at once,
  with no glide.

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

const reduced = useSyncExternalStore(watchMotionPolicy, () => motionPolicy.reduced, () => false);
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

Each time the carousel becomes active again, it waits a full five seconds before the next slide.

`threshold` is the fraction of the element's area that must be in the view: 0, the default, for any part of it, up to 1 for
all of it. An element taller or wider than the view reaches at most the fraction the view can hold, so keep it low for a tall
element. Under reduced motion, show the resting state (the first slide) rather than freezing on the current one: `state.reduced`
tells this case from the others.

`watchActive` does not know about the visitor: pause too while the pointer or keyboard focus is on the element, and offer a
visible pause control (WCAG 2.2.2) for content that moves for more than five seconds. An element that moves inside a box that
clips it (`overflow: hidden`) can watch that box instead: `viewedBox(element)` from `@udixio/motion` gives it, as a loop does.

### Motion per breakpoint

Each trigger of `attach()` and of the trigger attributes (`data-motion-presence`, `data-motion-hover`, `data-motion-in-view`
and so on) has a variable of its own, `--udx-motion-<word>`. It is read from the computed style each time the trigger plays,
and names the motion that trigger plays in place of the one it is bound with. The words are `enter` and `exit`, the two phases
of a presence, then the name of each trigger: `change`, `in-view`, `hover`, `focus`, `press`, `scroll`, `pointer` and `loop`.
An app state reads `--udx-motion-state-<name>`, and a defined trigger reads `--udx-motion-<name>`. The name of any defined
motion fits, whatever its kind:

```html
<li class="card" data-motion-presence="slide"></li>
```

```css
@media (min-width: 48rem) {
  .card {
    --udx-motion-enter: fade;
  }
}
```

Here the card slides in below `48rem`, and fades in from `48rem` up. Each trigger reads its variable when it plays: a presence
at its entry or its exit, an event at each occurrence, a change at each change, a state when it becomes active, a driver when
its drive is made, a loop when it starts, and an `in-view` element when it holds its first keyframe and again when it plays.
`none` turns the trigger off, and an empty variable keeps the bound motion. A trigger bound with no motion plays nothing,
whatever its variable says. A name that names no motion that plays is reported once per element and value in a development
build, and the bound motion plays. An exit with no motion of its own plays the entry backwards, and `--udx-motion-exit`
replaces that backwards motion alone, so the entry stays as it is. `--udx-motion: none` on an element or an ancestor still
switches its animations off, whatever these variables name.

`data-motion` and `motion()` are not triggers of `attach()`: they still take their motions from `--udx-motion`, as follows.

`--udx-motion` may name a defined motion as well as `none`. At each trigger (an entry, an exit, a replay, a loop that starts
or resumes), the element plays the named motion in place of its own, when the name is a defined motion of the same kind (a
presence, an emphasis, a reveal or a loop; a reveal is replaced by a reveal, never by a scrub). Tailwind sets the variable of a trigger by breakpoint, with one utility per trigger, and `motion-[name]` sets `--udx-motion`:

```html
<li data-motion-presence="slide" class="md:motion-enter-[fade]"></li>
```

Here the element slides in below `md`, and fades in from `md` up; its exit plays the entry backwards, so it fades out too. `slide` and `fade` are both presences. For `--udx-motion`, a name
of another kind, such as `fade` on a `rise` (a reveal), or one that is not defined, is ignored: the element plays its own
motion, and a development build reports it once. `none` still turns the motion off.
The binding's own triggers and its view options (`axis`, `repeat`) stay those of its definition.

### Scope: inspect and revert

`@udixio/motion/scope` holds two functions that the main entry does not load:

- `revert(root = document.documentElement)` destroys every motion under `root`, the root included: presence, emphasis,
  layout, reveal, scrub, loop, values, gestures and sequences. Each element is left in its stylesheet state. A connection
  that covers `root` stops observing it, and a connection made afterwards binds it again. Use it to tear down a section of
  a page, or in a test.
- `inspect(root = document.documentElement)` returns a plain report for development: the reduced-motion policy (and its
  source), each binding with its element (a short CSS path), kind, name, verb and state, and the defined motions. It changes
  nothing. Importing the entry also sets it as `udixio.motion.inspect` in development builds.

### Current limits

The package is under construction, so:

- All six verbs exist: `appear`, `emphasize`, `reveal`, `scrub`, `loop` and `layout`. An exit is given
  as `presence: { exit }`, not as a verb.
- At the end of a presence, emphasis or reveal motion, the end values stay inline on the element
  (`opacity`, `translate`, `scale`, `rotate`). A class that sets the same property on that element
  is overridden until the binding is destroyed. A loop and a scrub write nothing inline: while
  they run, their animation overrides the same property.
- Preset values are not calibrated yet.
- A value's number is rounded to four decimals. A `pointer` value is read over its element only.
  A `scroll` value follows the scroll of the window, not that of a scrolling element inside the page.
- A counter's number is the only text of its element: once the counter moves, the content of the
  element is replaced by it.
- A sequence is validated in every build, as a motion is. Within a step, the delays of a
  cascade are capped at `--udx-motion-stagger-max`, as for lists; the delays of `at` are not. The scale multiplies the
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
import { defineTokens, resolveSpring, type MotionScheme, type MotionTiming } from '@udixio/motion';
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
  } catch { return; } // support unknown
  const resolved = resolveSpring('spring.fast.spatial', { scheme, support: { linear, fallback } });
  const timing: MotionTiming = { duration: resolved.duration, easing: resolved.easing, delay: 0 };
  return waapiProvider.animate({ target, keyframes: [{ x: 0 }, { x: 100 }], timing });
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
be overridden through the CSS cascade. `stagger.max` caps relative start delay,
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
This entry supplies token values and the scale. A motion multiplies its durations and its delays by the scale, and never a distance: at 0.5 a presence, an emphasis, a reveal, a loop or a layout flight travels its whole distance in half the time, and a scrub keeps the distances of its keyframes. A gesture keeps its own release. The delays are those of a cascade and its cap, the start of a sequence step placed by an `at` token, and the `delay` of `animateStyle`; `animateStyle` multiplies its duration too, and a scale of 0 shows its end frame at once. The entry does not apply the scale to animations or implement a motion provider or integrate the policy reader (`@udixio/motion/policy`) into a runtime.

The public motion vocabulary includes `Verb`, `SpringRef`, and `ReducedRender`.
The complete declarative `MotionSpec` is not exported yet: the domains of scroll ranges and shared keys remain unspecified, and the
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
transition-duration: calc(var(--udx-motion-duration-medium2) * var(--udx-motion-scale));
transition-timing-function: var(--udx-motion-easing-standard);
```

Local CSS overrides do not change the JavaScript table. The caller applies
reduced rendering, including the disappearance fade exception; a zero scale
alone does not implement static, neutral or frozen rendering. Do not pass a
zero duration to a provider; apply the appropriate reduced rendering.

The document stylesheet imports generated spring and curve stylesheets. Keep
these sibling CSS files together when serving or copying the package assets.

### Search outline transitions

Search works without importing motion CSS: its outlines use 200 ms, `cubic-bezier(0, 0, 0.2, 1)`, and scale 1. Import `@udixio/motion/motion.css` explicitly at the document level to provide `--udx-motion-duration-short4`, `--udx-motion-easing-standard-decelerate`, and `--udx-motion-scale`. The token easing differs from the historical fallback. Valid local variable overrides inherit according to the CSS cascade; custom classes may also replace the transition.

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
