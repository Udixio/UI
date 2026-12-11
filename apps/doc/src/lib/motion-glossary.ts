/**
 * The words of the Animation section, defined once on /motion/glossary, each under the anchor `#term-<slug>`.
 *
 * A page links a term to its definition with `glossaryHref`:
 *
 * @example
 * ```astro
 * ---
 * import { glossaryHref } from '@/lib/motion-glossary';
 * ---
 * <p>The <a href={glossaryHref('binding')}>binding</a> replays the emphasis.</p>
 * ```
 *
 * A definition is one to three sentences, in the second person. Text between backticks is shown as inline code.
 */
export type MotionTerm = {
  /** The term as the documentation writes it. */
  term: string;
  /** The end of the anchor: the term is defined at `#term-<slug>`. */
  slug: string;
  /** Other words that mean the same term, so that `glossaryHref` finds it by them too (a plural, a verb form). */
  aliases?: readonly string[];
  /** The definition. Text between backticks is inline code. */
  definition: string;
  /** The page that tells more, if any. */
  see?: { label: string; href: string };
};

/** The page that holds the glossary. */
export const GLOSSARY_PAGE = '/motion/glossary';

/** Every term of the Animation section, in alphabetical order. */
export const MOTION_GLOSSARY: readonly MotionTerm[] = [
  {
    term: 'at rest',
    slug: 'at-rest',
    aliases: ['rest', 'resting'],
    definition:
      "The state of an element once its motion has ended. A motion never writes the inline style: at rest, each property shows what your stylesheet and classes give it, unless the motion keeps its last frame (`atEnd: 'keep'`, the default of a change, a reveal and a play from script), which shows in their place while it is kept.",
  },
  {
    term: 'attach',
    slug: 'attach',
    aliases: ['attaches', 'attached', 'attaching'],
    definition:
      'The call that binds the triggers of an element: `attach(element, triggers)` returns an `Attachment`, whose `update()`, `setPresent()`, `play()` and `detach()` act on them.',
  },
  {
    term: 'axis split',
    slug: 'axis-split',
    aliases: ['axis splits', 'split per axis'],
    definition:
      'The split of `translate` or `scale` into its two axes, so that two motions can write the two axes of one property at once: while two claims need them, the registry animates each axis on its own. It is loaded on demand, from `@udixio/motion/axis-split`, and until it lands the two motions cover each other.',
  },
  {
    term: 'backend',
    slug: 'backend',
    aliases: ['backends'],
    definition:
      'The engine that plays an animation: `waapi`, the Web Animations API of the browser, or `animejs`, the anime.js library. The runtime plays its motions with the Web Animations API. The word matters when you call a provider, or `resolveSpring()`, which picks the curve that a backend supports.',
    see: { label: 'Tokens', href: '/motion/tokens' },
  },
  {
    term: 'binding',
    slug: 'binding',
    aliases: ['bindings', 'bound', 'bind'],
    definition:
      'The link between one element and one motion, made when you attach the motion through a trigger. It knows the trigger it plays on, whether it is active and the handle of its last play, and `detach()` removes that trigger from the element. `attach()` returns the attachment, whose `play({ trigger })` replays a trigger and `setPresent()` shows or hides the element; `getBinding(element, trigger)` returns the binding of one trigger.',
    see: { label: 'API', href: '/motion/api' },
  },
  {
    term: 'box',
    slug: 'box',
    aliases: [
      'boxes',
      'host',
      'hosts',
      'no box',
      'data-motion-box',
      'no box to give',
    ],
    definition:
      'The element that gets the pixels of a motion: the one whose styles it animates. An element is its own box, unless it is declared with no box, as a Udixio component\'s host is (`data-motion-box="child"`, an own `display: contents`, or the `boxless` option): that host gives its motion to its direct child marked `data-motion-box`, or else to its first element child. The host carries the state (`hidden`, `data-motion-presence`, `inert`) and the box the pixels; `data-motion-box="none"` says an element has no box to give, and a motion on it binds nothing.',
    see: {
      label: 'Choosing an API',
      href: '/motion/choosing-an-api#element-or-component',
    },
  },
  {
    term: 'bridge',
    slug: 'bridge',
    aliases: ['bridges'],
    definition:
      'While a property is split, the hold that gives its value back to the property: one zero-duration animation whose keyframe reads the two axes of the split. It is made again when an axis changes, and it is cancelled when the split merges.',
  },
  {
    term: 'channel',
    slug: 'channel',
    aliases: ['channels'],
    definition:
      "A property that a motion writes on an element, such as `opacity`, `x` or a colour. When two motions write one channel, one of them shows: a presence wins over a press, a press over a hover, a hover over a kept frame. `translate` and `scale` have two channels each, one per axis (`x` and `y`, `scaleX` and `scaleY`), which two motions can write side by side. A pointer value with `axis: 'both'` has no channels but two axes, written to `--udx-motion-value-<name>-x` and `--udx-motion-value-<name>-y`.",
    see: { label: 'Values', href: '/motion/values' },
  },
  {
    term: 'definition',
    slug: 'definition',
    aliases: ['define', 'defined', 'reference', 'references', 'as references'],
    definition:
      '`defineMotion(name, spec)` registers a motion under its name, for the whole page, and returns its reference: `{ name, spec }`. You attach a motion by its name or by its reference. Defining a name again with the same spec returns the same reference; with another spec, it throws. `@udixio/motion/presets` exports the reference of each preset.',
    see: { label: 'Presets', href: '/motion/presets' },
  },
  {
    term: 'development checks',
    slug: 'development-checks',
    aliases: ['development', 'in development'],
    definition:
      'The console reports that are made while you develop, such as an unknown name, an exit that keeps focus with nowhere to send it, and a `--udx-motion` that names a motion of another channel; in HTML, also a second motion of a channel the element already holds. They run where `process.env.NODE_ENV` is not `production`, and always in the `development` build that a bundler picks in development mode. A page without a bundler has them off, and so does a production build: `development: true` asks for them only in a build that keeps the checks, and `development: false` silences them. They are reports only: an invalid definition throws in every build, and an invalid spec given inline plays nothing in every build.',
    see: {
      label: 'Troubleshooting',
      href: '/motion/troubleshooting#development-checks',
    },
  },
  {
    term: 'driver contract',
    slug: 'driver-contract',
    aliases: ['driver contracts', 'driver trigger', 'driver triggers'],
    definition:
      'The contract of a trigger that drives a motion with a progress from 0 to 1: its watcher calls `set(progress)` as its source moves, and the motion follows it. A driver may give a native timeline, which the browser runs where it has one: `scroll`, the built-in driver, uses it there and measures the scroll in JavaScript elsewhere.',
  },
  {
    term: 'emphasis',
    slug: 'emphasis',
    aliases: ['emphases', 'emphasize'],
    definition:
      'A motion that a change of value or a press plays on an element that stays in place, such as a dip or a shake. It replays from its first keyframe each time its trigger fires.',
    see: { label: 'On change', href: '/motion/emphasis' },
  },
  {
    term: 'end frame',
    slug: 'end-frame',
    aliases: ['end frames'],
    definition:
      'The keyframe that a play ends on, as written: the first one when the play alternates over an even number of iterations, the last one otherwise. A channel that keyframe leaves out ends on what is under the play, and a `null` clears what was kept.',
  },
  {
    term: 'entry and exit',
    slug: 'entry-and-exit',
    aliases: ['entry', 'entries', 'exit', 'exits', 'enter', 'leave'],
    definition:
      'The two halves of a presence. The entry plays when the element is shown or inserted. The exit plays when it is hidden or removed: the element stays on the page, `inert`, until the exit has ended. In this documentation, an entry is always the entry of a presence: the path you import a part of the package from is its import path.',
    see: { label: 'Presence', href: '/motion/presence' },
  },
  {
    term: 'event contract',
    slug: 'event-contract',
    aliases: ['event contracts', 'event trigger', 'event triggers'],
    definition:
      'The contract of a trigger that plays a motion once per occurrence: its watcher calls `fire()`, and the motion plays from its first keyframe. The presence is one, with two slots, `enter` and `exit`, and so is a play that you start with `Attachment.play()`. When two motions write one property, a presence wins over a play, which wins over a state.',
  },
  {
    term: 'frame',
    slug: 'frame',
    aliases: ['frames'],
    definition:
      'The visual state that the registry paints on an element at one moment: the fields of one keyframe, the last keyframe of a held state, or a kept frame. A motion goes through its frames in the order of its keyframes. A held state and a kept frame are animations that stay on the element: one per property, until the state stops, the frame is replaced or the element is detached. While a property is held, an inline style the page writes on it is not seen: change it with a motion, or let the state stop first. In Firefox, a rest that the stylesheet changes while a motion returns to it (a class, a breakpoint, a `:hover` rule) is followed two frames later than in the other browsers.',
  },
  {
    term: 'free spring',
    slug: 'free-spring',
    aliases: ['free springs'],
    definition:
      'A spring that you give its own `stiffness` and `dampingRatio`, rather than a token. It plays as a sampled `linear()` easing, and it is accepted when it settles within 5 seconds, with a damping ratio of at least 0.2 and a stiffness of at most 100 000; a spring outside these bounds is refused.',
  },
  {
    term: 'gesture',
    slug: 'gesture',
    aliases: ['gestures'],
    definition:
      'A way to move an element with the pointer, with a keyboard alternative. You define it with `defineGesture`, whose `type` option names it: `drag`, `swipe` or `reorder`. You attach it as you attach a motion. An element carries one gesture at a time.',
    see: { label: 'Gestures', href: '/motion/gestures' },
  },
  {
    term: 'handle',
    slug: 'handle',
    aliases: ['handles'],
    definition:
      "The control of one motion while it plays: `pause()`, `play()`, `reverse()`, `seek()` and `cancel()`, its `duration` (one iteration), its `end` (every iteration included) and its `currentTime`, and `finished`, a promise that resolves to `'finished'` or `'cancelled'` and never rejects. A binding gives the handle of its last play as `handle`.",
    see: { label: 'API', href: '/motion/api' },
  },
  {
    term: 'import path',
    slug: 'import-path',
    aliases: ['import paths', 'subpath', 'presets import path'],
    definition:
      'The path you import a part of the package from, such as `@udixio/motion/value` or `@udixio/motion/presets`. `@udixio/motion` does not contain the others, so a page loads only what it uses. The API reference lists every import path with its exports.',
    see: { label: 'API', href: '/motion/api#entries' },
  },
  {
    term: 'interrupt',
    slug: 'interrupt',
    aliases: ['carry', 'restart'],
    definition:
      'What a motion does when it is triggered again while it still plays. With `restart`, it plays again from its first keyframe. With `carry`, it goes on from where the element is. Emphasis and layout motions take the option.',
  },
  {
    term: 'kept frame',
    slug: 'kept-frame',
    aliases: ['kept frames', 'kept'],
    definition:
      "The frame that a state or a driver leaves on an element when it stops: the value the element shows is kept as an animation of its own, instead of going back to rest at once. A held state and a kept frame are animations that stay on the element: one per property, until the state stops, the frame is replaced or the element is detached. `animateStyle` with `atEnd: \'keep\'` leaves one per channel its last keyframe names. A kept frame survives a release, is replaced by a new keep on the same channel, is removed by a `null` or an `auto` size on that channel, and by `detach()`. A kept frame of `translate`, `scale`, `rotate` or `opacity` keeps its element on a compositor layer of its own in Chromium until it is removed, and while two motions share `translate` or `scale`, that property is animated on the main thread.",
  },
  {
    term: 'keyframes',
    slug: 'keyframes',
    aliases: ['keyframe', 'field', 'fields'],
    definition:
      'The visual states a motion goes through, from the first to the last. Each keyframe sets CSS properties: any property, in camelCase or as a `--custom` one, plus the shorthands `x`, `y`, `scale` and `rotate`, and `draw` and `along` for SVG. A layout motion has none.',
    see: { label: 'Presets', href: '/motion/presets' },
  },
  {
    term: 'kind',
    slug: 'kind',
    aliases: ['kinds'],
    definition:
      'The family of a trigger, by when it plays: presence, change, view, state, scroll, loop or layout. Each trigger on an element takes one motion. A component can hold a channel, its presence or its layout on an element it animates itself: see reserved channel. A gesture is not a trigger: its type, drag, swipe or reorder, names what it does.',
  },
  {
    term: 'layout',
    slug: 'layout',
    aliases: ['layout motion'],
    definition:
      'The motion of the `layout` trigger. When the layout around the element changes, the element moves from its old box to its new one, and nothing is left inline at the end. It has no keyframes.',
    see: { label: 'Layout', href: '/motion/layout' },
  },
  {
    term: 'loop',
    slug: 'loop',
    aliases: ['loops'],
    definition:
      'A motion that plays forever from the moment it is bound, on the `loop` trigger. It pauses by itself while its element is out of view or its tab is hidden. A page holds it with the `paused` option, or pauses and resumes it with the handle that `getBinding(element, "loop")` returns.',
    see: { label: 'Loop', href: '/motion/loop' },
  },
  {
    term: 'motion',
    slug: 'motion',
    aliases: ['motions'],
    definition:
      'A named description of how an element moves: its keyframes and its timing. You define it once with `defineMotion()`, and attach it to as many elements as you need, each through a trigger.',
  },
  {
    term: 'phase',
    slug: 'phase',
    aliases: ['phases'],
    definition:
      'The state of an element in a presence, written as `data-motion-phase`: `enter` while its entry plays, `rest` once the entry has ended, and `exit` from the start of its exit. Do not confuse it with `data-motion-presence`, the attribute that names the presence motion of an element in HTML.',
  },
  {
    term: 'policy',
    slug: 'policy',
    aliases: ['reduced motion', 'reduced-motion policy'],
    definition:
      'The reduced-motion rule that every motion follows. Motion is reduced when `<html data-motion-policy="reduce">` is set, or else when the system asks for it (`prefers-reduced-motion: reduce`). Each trigger then has its reduced form: a presence shows a short fade, a state shows its end frame, a view shows at once, and a scroll stays still.',
    see: { label: 'Accessibility', href: '/motion/accessibility' },
  },
  {
    term: 'presence',
    slug: 'presence',
    aliases: ['presences'],
    definition:
      'Whether an element is on the page. Showing it plays the entry of its presence motion, and hiding or removing it plays its exit first. While it is bound, the element carries `data-motion-phase`: `enter`, `rest` or `exit`.',
    see: { label: 'Presence', href: '/motion/presence' },
  },
  {
    term: 'preset',
    slug: 'preset',
    aliases: ['presets'],
    definition:
      'A motion that the library has already defined. Importing `@udixio/motion/presets` defines ten of them, such as `fade`, `rise`, `dip` and `shake`, so that you can name them on an element.',
    see: { label: 'Presets', href: '/motion/presets' },
  },
  {
    term: 'provider',
    slug: 'provider',
    aliases: ['providers', 'raw provider'],
    definition:
      'A low-level player for one backend: `waapiProvider` or `animejsProvider`, each from its import path under `@udixio/motion/providers/`. Its `animate()` plays keyframes on an element and returns a handle, and that is all: no name, no binding, no reduced-motion policy. Apply the policy yourself before you call it. The runtime does not need a provider from you.',
    see: { label: 'API', href: '/motion/api' },
  },
  {
    term: 'reserved channel',
    slug: 'reserved-channel',
    aliases: [
      'reserved channels',
      'reserved',
      'reserveMotion',
      'holds a channel',
    ],
    definition:
      'A channel that a component holds on an element it animates itself, through `reserveMotion()`: a Snackbar holds the presence, the opacity and the scale of its panel. A motion of that channel bound there is ignored, and development names the owner; a motion of another channel still plays. `inspect().reservations` lists each reservation, with the component as its `owner`.',
    see: { label: 'How it works', href: '/motion/how-it-works#stacking' },
  },
  {
    term: 'runtime',
    slug: 'runtime',
    definition:
      'The code of `@udixio/motion` that plays the motions. There is one per page, shared by every copy of the package and every framework adapter: it holds the definitions, the reduced-motion policy and the frame loop. In HTML, `connectMotion()` connects your page to it.',
  },
  {
    term: 'scheme',
    slug: 'scheme',
    aliases: ['schemes', 'expressive', 'standard'],
    definition:
      'The set of spring values the tokens take: `expressive`, the default, or `standard`. In the expressive scheme the fast spatial spring overshoots by about 9.5 %; in the standard one, the spatial springs overshoot by about 0.15 %. `data-motion-scheme="standard"` on `<html>` selects the standard scheme for the runtime and for the stylesheet; `defineTokens({ scheme })` chooses it for the values you read in TypeScript.',
    see: { label: 'Tokens', href: '/motion/tokens' },
  },
  {
    term: 'scope',
    slug: 'scope',
    aliases: ['scopes', 'layout scope'],
    definition:
      'The part of the page that a layout motion watches: the closest ancestor with `data-motion-scope`, or else the parent of the element. A change outside the scope does not move the element. The import path `@udixio/motion/scope` is a different thing: its `inspect()` and `revert()` act on every motion under a root element.',
    see: { label: 'Layout', href: '/motion/layout' },
  },
  {
    term: 'sequence',
    slug: 'sequence',
    aliases: ['sequences'],
    definition:
      'A timeline of steps played on the children of one root, with one handle. You define it with `defineSequence`: each step is a motion with its keyframes, `timing`, `reduced`, `stagger` and `origin`, plus `at`, which says when the step starts. Each child names its step with `data-motion-step`.',
    see: { label: 'Sequences', href: '/motion/sequences' },
  },
  {
    term: 'settled',
    slug: 'settled',
    aliases: ['settle'],
    definition:
      'A present element that is bound as already in place: no entry plays. `connectMotion()` settles the elements that are on the page when it connects. React settles server-rendered content when it hydrates, Angular marks its server render so that it is settled, and Svelte settles the content the page had before it attached. A presence with `enterOnAttach: false` does the same for an element attached later.',
  },
  {
    term: 'shared identity',
    slug: 'shared-identity',
    aliases: ['shared'],
    definition:
      'A key that two layout motions share, given with the `shared` option (`data-motion-shared` in HTML). When one element leaves and the other appears, the new one morphs from the place and size of the old one. `shared` is an option of the `layout` trigger.',
    see: { label: 'Shared elements', href: '/motion/shared-elements' },
  },
  {
    term: 'spatial and effects springs',
    slug: 'spatial-effects',
    aliases: [
      'spatial',
      'effects',
      'spatial spring',
      'effects spring',
      'spring',
      'springs',
    ],
    definition:
      'The two families of spring tokens, each fast, default or slow. Spatial springs move position, scale and rotation, and may overshoot a little: the fast one by about 9.5 %. Effects springs change opacity and the drawn stroke of a shape, and never overshoot. By default, an `appear` motion moves its spatial fields on the default spatial spring, and its opacity on the default effects spring.',
    see: { label: 'Tokens', href: '/motion/tokens' },
  },
  {
    term: 'split',
    slug: 'split',
    definition:
      'An option that cuts the text of the element into `words`, `chars` or `lines`, and plays the motion on each piece, one after another.',
    see: { label: 'Text', href: '/motion/text' },
  },
  {
    term: 'stagger',
    slug: 'stagger',
    aliases: ['staggered'],
    definition:
      'The delay between elements that start together: `tight`, `normal` or `loose`, 20, 50 and 100 ms by default. They start one after another, in visual order, from the side that `origin` names.',
    see: { label: 'Lists', href: '/motion/lists' },
  },
  {
    term: 'state contract',
    slug: 'state-contract',
    aliases: ['state contracts', 'state trigger', 'state triggers'],
    definition:
      'The contract of a trigger that holds a motion for as long as a state is active: its watcher calls `set` at once with the state the element is in, then `set(true)` when the state begins and `set(false)` when it ends, and the motion end is held on the element until then. `hover` is one, and `press` another: on one property, `press` wins over `focus`, which wins over `hover`.',
  },
  {
    term: 'target',
    slug: 'target',
    aliases: ['targets'],
    definition:
      'What a motion plays on: the element, each item of a list (a stagger), each piece of a split text, the stroke of an SVG shape, or two elements linked by a key.',
    see: { label: 'Lists', href: '/motion/lists' },
  },
  {
    term: 'token',
    slug: 'token',
    aliases: ['tokens'],
    definition:
      'A named value of the motion system, shared with the components: springs such as `spring.fast.spatial`, durations such as `duration.medium2`, easings, distances and stagger steps. A motion names its timing with a token, and the tokens are also CSS variables, `--udx-motion-…`.',
    see: { label: 'Tokens', href: '/motion/tokens' },
  },
  {
    term: 'trigger',
    slug: 'trigger',
    aliases: ['triggers', 'triggered'],
    definition:
      'What makes a bound motion play: a presence when the element is shown or hidden, a change when its watched value changes, a view when it enters the viewport, a hover, focus or press, a state of the app, the scroll position, the pointer, or a layout change. A loop starts as soon as it is bound. `play()` replays a change, a view or a layout.',
  },
  {
    term: 'value',
    slug: 'value',
    aliases: ['values'],
    definition:
      'A number that follows a source (the pointer, the scroll, or a state you set) and is written on the element as a CSS variable, `--udx-motion-value-<name>`. A value is not a motion: your CSS decides what the number changes.',
    see: { label: 'Values', href: '/motion/values' },
  },
  {
    term: 'verb',
    slug: 'verb',
    aliases: ['verbs'],
    definition:
      'The option of a sequence that says when it plays: `appear` when its root is bound while it is inserted, or `reveal` when its root enters the view. A motion has no verb: the trigger that you name on the element says when it plays. See sequence and trigger.',
  },
  {
    term: 'view motion',
    slug: 'view-motion',
    aliases: ['view', 'reveal', 'scrub'],
    definition:
      'A motion that the viewport drives. The `inView` trigger plays it when the element scrolls into view, and the `scroll` trigger follows the scroll position. Each is a trigger of its own, with one motion.',
    see: { label: 'In view', href: '/motion/reveal' },
  },
];

/** The anchor id of a term: `term-<slug>`. */
export function glossaryAnchor(term: MotionTerm): string {
  return `term-${term.slug}`;
}

/** The terms by every word that names them (term, slug and aliases), in lower case. */
const BY_WORD = new Map<string, MotionTerm>();
for (const entry of MOTION_GLOSSARY) {
  for (const word of [entry.term, entry.slug, ...(entry.aliases ?? [])]) {
    const key = word.toLowerCase();
    if (!BY_WORD.has(key)) BY_WORD.set(key, entry);
  }
}

/** The term a word names, by its term, its slug or one of its aliases, ignoring case. */
export function findTerm(word: string): MotionTerm | undefined {
  return BY_WORD.get(word.toLowerCase());
}

/**
 * The link to the definition of a term: `/motion/glossary#term-<slug>`.
 * @param word - The term, its slug or one of its aliases, in any case.
 * @returns The link; throws for a word the glossary does not define, so that a typo fails the build.
 */
export function glossaryHref(word: string): string {
  const entry = findTerm(word);
  if (!entry)
    throw new Error(`motion-glossary: "${word}" is not a term of the glossary`);
  return `${GLOSSARY_PAGE}#${glossaryAnchor(entry)}`;
}

/** Every term with its anchor and link, for a page that lists them or a check that tests them. */
export const GLOSSARY_ANCHORS: readonly {
  term: string;
  anchor: string;
  href: string;
}[] = MOTION_GLOSSARY.map((entry) => ({
  term: entry.term,
  anchor: glossaryAnchor(entry),
  href: `${GLOSSARY_PAGE}#${glossaryAnchor(entry)}`,
}));
