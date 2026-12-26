import { BUILT_IN_FACTS } from './built-in-triggers.js';
import { claimsOf, type ClaimListeners, type HeldClaim } from './claims.js';
import { composeHandles, endOf, seekToEnd, settledHandle } from './compose.js';
import type { MotionHandle, VisualFrame } from './contract.js';
import {
  assertName,
  issuesUnder,
  validateMotionSpec,
  type MotionReading,
} from './define-motion.js';
import {
  canonicalOf as canonicalMotionOf,
  type MotionSpec,
} from './definition-store.js';
import { provideSequences } from './feature-loader.js';
import { channelsOf, keyframeList } from './keyframes.js';
import { motionManifestBase, NAME_PATTERN } from './manifest-contract.js';
import type { MotionValidationCode } from './manifest-validation.js';
import { playManual, sourceOf } from './manual-play.js';
import { timeScaleIn } from './motion-style.js';
import { readMotion } from './read-motion.js';
import { readReducedWord } from './reduced-form.js';
import {
  resolveSequence,
  sequenceDefinitions,
  sequenceListeners,
} from './registries.js';
import {
  getMotionRuntime,
  retainMotionRuntime,
  type MotionRuntime,
} from './runtime.js';
import {
  staggerCap,
  staggerDelay,
  staggerStep,
  visualRanks,
  type StaggerOptions,
} from './stagger.js';
import { AT_ONCE_PLAN } from './timing-plan.js';
import type { Timing } from './tokens.js';
import { watchView } from './viewport.js';

export { onSequenceDefined, resolveSequence } from './registries.js';

/** One group of elements of a sequence: the children of the root that carry its `data-motion-step`. */
export interface SequenceStep {
  /** Non-empty, as for an appear motion. */
  keyframes: VisualFrame[];
  /** A spring token, a free spring (`{ stiffness, dampingRatio }`) or a curve (`{ duration, easing }`); without it, the springs of an appear motion. */
  timing?: Timing;
  /** What the step shows under reduced motion, as for an appear motion: `fade` or `instant`. */
  reduced?: 'fade' | 'instant';
  /** The cascade of the step's elements, in visual order. */
  stagger?: StaggerOptions['stagger'];
  /** Where the cascade starts: `first`, `last` or `center`. */
  origin?: StaggerOptions['origin'];
  /**
   * The name of an EARLIER step, which this step starts with; or `+=tight`, `+=normal` or `+=loose`: that token's delay
   * after the previous step starts. Without `at`, the step starts when everything before it has ended.
   */
  at?: string;
}

/**
 * The step names the types know, so that they autocomplete where a step is named (`step` on React's `Motion`): an app adds
 * the step names of its sequences to this interface with declaration merging (`interface SequenceStepRegistry { title:
 * true }`). A name missing here still works, as a string: see `SequenceStepName`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-empty-interface -- filled by the app's declaration merging.
export interface SequenceStepRegistry {}

/** A step name: one of the registered names, or any string, so that the names that are not registered keep working. */
export type SequenceStepName = keyof SequenceStepRegistry | (string & {});

/** A choreography: `appear` (default) plays when bound while inserted, or on play(); `reveal` when the root enters the view. */
export interface SequenceSpec {
  /**
   * `appear` plays when the root is bound while inserted, or on `play()`; `reveal` plays when the root enters the view.
   * @defaultValue 'appear'
   */
  verb?: 'appear' | 'reveal';
  /** The steps, by name, in the order they play: the elements of a step carry `data-motion-step="<name>"`. */
  steps: Record<string, SequenceStep>;
}

/** Named, validated sequence definition. */
export interface SequenceRef<N extends string = string> {
  /** The name the sequence was defined with. */
  readonly name: N;
  /** The validated definition. */
  readonly spec: Readonly<SequenceSpec>;
}

/** A sequence bound to a root: one handle for the whole choreography. */
export interface SequenceBinding {
  /** The handle of the latest play, or null before the first one. */
  readonly handle: MotionHandle | null;
  /** Replay from the start: what runs is cancelled first. */
  play(): MotionHandle;
  /** Cancel what runs and release the elements of every step. */
  destroy(): void;
}

type Token = NonNullable<SequenceStep['stagger']>;

const TOKENS: readonly Token[] = ['tight', 'normal', 'loose'];
const VERBS: readonly string[] = ['appear', 'reveal'];
const STEP_FIELDS = [
  'keyframes',
  'timing',
  'reduced',
  'stagger',
  'origin',
  'at',
] as const;
/** Whether a key is a field a step plays (`STEP_FIELDS`). */
function isStepField(key: string): key is (typeof STEP_FIELDS)[number] {
  return (STEP_FIELDS as readonly string[]).includes(key);
}
/** The sequence bound to each root. */
const bindings = new WeakMap<Element, SequenceBinding>();

/** The stagger token of an `at` such as `+=normal`, or undefined. */
function tokenOf(at: string): Token | undefined {
  if (!at.startsWith('+=')) return undefined;
  const token = at.slice(2);
  return TOKENS.find((each) => each === token);
}

type Issue = { path: string; code: MotionValidationCode };

/** The issues of a sequence spec, step by step; an empty list when it is valid. */
function issuesOf(spec: unknown): Issue[] {
  if (typeof spec !== 'object' || spec === null || Array.isArray(spec))
    return [{ path: '', code: 'type' }];
  const record = spec as Record<string, unknown>;
  const issues: Issue[] = [];
  for (const key of Object.keys(record))
    if (key !== 'verb' && key !== 'steps')
      issues.push({ path: `/${key}`, code: 'unknown_field' });
  if (
    record.verb !== undefined &&
    !(typeof record.verb === 'string' && VERBS.includes(record.verb))
  )
    issues.push({
      path: '/verb',
      code: typeof record.verb === 'string' ? 'invalid_value' : 'type',
    });
  const steps = record.steps;
  if (typeof steps !== 'object' || steps === null || Array.isArray(steps))
    return [...issues, { path: '/steps', code: 'type' }];
  const names = Object.keys(steps);
  if (names.length === 0) issues.push({ path: '/steps', code: 'empty' });
  names.forEach((name, index) => {
    const base = `/steps/${name}`;
    if (!NAME_PATTERN.test(name))
      issues.push({ path: base, code: 'invalid_value' });
    const step = (steps as Record<string, unknown>)[name];
    if (typeof step !== 'object' || step === null || Array.isArray(step)) {
      issues.push({ path: base, code: 'type' });
      return;
    }
    const fields = Object.fromEntries(
      Object.entries(step).filter(
        ([key, value]) => value !== undefined && key !== 'at',
      ),
    );
    // A step plays the fields of STEP_FIELDS and no others: whatever an appear motion takes, the rest is refused here,
    // so that canonicalStep never drops a field the author wrote (a verb, split, exit, iterations, delay...).
    for (const key of Object.keys(fields))
      if (!isStepField(key))
        issues.push({ path: `${base}/${key}`, code: 'unknown_field' });
    const played = Object.fromEntries(
      Object.entries(fields).filter(([key]) => isStepField(key)),
    );
    // The cascade and the reduced form are the step's own words, checked against the manifest's domains.
    if (
      played.reduced !== undefined &&
      !APPEAR_RENDERS.includes(String(played.reduced))
    )
      issues.push({ path: `${base}/reduced`, code: 'invalid_value' });
    if (
      played.stagger !== undefined &&
      !STAGGER_TOKENS.includes(String(played.stagger))
    )
      issues.push({ path: `${base}/stagger`, code: 'invalid_value' });
    if (played.origin !== undefined && !ORIGINS.includes(String(played.origin)))
      issues.push({ path: `${base}/origin`, code: 'invalid_value' });
    // The step is validated as a motion; its `at` belongs to the sequence, not to the motion.
    for (const issue of stepMotionIssues(motionFieldsOf(played)))
      issues.push(issueOf(issue, base));
    const at = (step as { at?: unknown }).at;
    if (at !== undefined) {
      if (typeof at !== 'string')
        issues.push({ path: `${base}/at`, code: 'type' });
      else if (!names.slice(0, index).includes(at) && tokenOf(at) === undefined)
        issues.push({ path: `${base}/at`, code: 'invalid_value' });
    }
  });
  return issues;
}

/**
 * A step, canonical as a motion is: its fields in a fixed order, its keyframes and timing in the order of a canonical motion
 * spec (`canonicalOf`), frozen at every level. Structurally equal steps give equal canonical steps.
 */
function canonicalStep(step: SequenceStep): Readonly<SequenceStep> {
  const fields = Object.fromEntries(
    Object.entries(step).filter(
      ([key, value]) => value !== undefined && key !== 'at',
    ),
  );
  const motion = canonicalMotionOf(motionFieldsOf(fields)) as unknown as Record<
    string,
    unknown
  >;
  const copy: Record<string, unknown> = {};
  for (const field of STEP_FIELDS) {
    // The motion's keyframes and timing are canonical; the step's own words and its reduced form are kept as written.
    const value =
      field === 'keyframes' || field === 'timing'
        ? motion[field]
        : step[field as keyof SequenceStep];
    if (value !== undefined) copy[field] = value;
  }
  return Object.freeze(copy) as Readonly<SequenceStep>;
}

/** The canonical spec: validated in every build, as a motion is. */
function canonicalOf(spec: SequenceSpec): Readonly<SequenceSpec> {
  const issues = issuesOf(spec);
  if (issues.length > 0)
    throw new TypeError(
      `Invalid sequence spec: ${issues.map(({ path, code }) => `${path}: ${code}`).join('; ')}`,
    );
  const steps: Record<string, Readonly<SequenceStep>> = {};
  for (const [name, step] of Object.entries(spec.steps))
    steps[name] = canonicalStep(step);
  return Object.freeze({
    verb: spec.verb ?? 'appear',
    steps: Object.freeze(steps),
  });
}

/**
 * Define a named sequence. Re-defining a name with a structurally equal spec returns the existing reference, compared as
 * `defineMotion` compares (fields and keys in any order); a different spec throws. The spec is validated in every build.
 * @param name - A kebab-case name, unique on the page.
 * @param spec - The verb and the named steps.
 * @returns The reference of the definition.
 */
export function defineSequence<N extends string>(
  name: N,
  spec: SequenceSpec,
): SequenceRef<N> {
  assertName(name, 'Sequence name');
  const canonical = canonicalOf(spec);
  const registry = sequenceDefinitions();
  const existing = registry.get(name);
  if (existing) {
    if (JSON.stringify(existing.spec) === JSON.stringify(canonical))
      return existing as SequenceRef<N>;
    throw new Error(
      `Sequence "${name}" is already defined with a different spec`,
    );
  }
  const ref = Object.freeze({ name, spec: canonical });
  registry.set(name, ref);
  for (const listener of [...sequenceListeners()]) {
    try {
      listener(ref);
    } catch (error) {
      console.error('[@udixio/motion] A sequence listener failed:', error);
    }
  }
  return ref;
}

/**
 * The sequence bound to a root, if any.
 * @param root - The root element.
 * @returns Its sequence binding, or undefined.
 */
export function getSequence(root: Element): SequenceBinding | undefined {
  return bindings.get(root);
}

/** The reduced form of a step that names none: the one of the presence trigger, which a step plays as an entry. */
const APPEAR_REDUCED = BUILT_IN_FACTS.presence.reduced;

/** The reduced words a step takes: the renders of an entry, `instant` being the word for the end state. */
const APPEAR_RENDERS: readonly string[] = ['fade', 'instant'];

/** The cascade's tokens and origins, as the manifest names them. */
const STAGGER_TOKENS: readonly string[] = motionManifestBase.domains.stagger;
const ORIGINS: readonly string[] = motionManifestBase.domains.origin;

/** The fields a step takes that are its own, not a motion's: its `at`, and its cascade (`stagger`, `origin`). */
const OWN_FIELDS: readonly string[] = ['at', 'stagger', 'origin'];

/** The issues of a step's motion: those of the spec, else those it has as an event, which every step is. */
function stepMotionIssues(motion: Readonly<MotionSpec>): readonly string[] {
  const issues = validateMotionSpec(motion);
  return issues.length > 0
    ? issues
    : issuesUnder(
        { frames: keyframeList(motion.keyframes ?? []), timing: motion.timing },
        'event',
      );
}

/** A step's fields as a motion: the fields that are not the step's own, with `instant` read as the word `end`. */
function motionFieldsOf(fields: Record<string, unknown>): Readonly<MotionSpec> {
  const motion = Object.fromEntries(
    Object.entries(fields).filter(([key]) => !OWN_FIELDS.includes(key)),
  );
  if (motion.reduced !== undefined)
    motion.reduced = readReducedWord(String(motion.reduced)) ?? motion.reduced;
  // The validator reads what the fields hold: a field it refuses is refused there, with its path.
  return motion as Readonly<MotionSpec>;
}

/** A step read as a motion: the step without its `at`, and its reduced form, the appear one when it names none. */
function readingOf(name: string, step: Readonly<SequenceStep>): MotionReading {
  const fields = Object.fromEntries(
    Object.entries(step).filter(
      ([key, value]) => key !== 'at' && value !== undefined,
    ),
  );
  const read = readMotion({
    reduced: APPEAR_REDUCED,
    ...motionFieldsOf(fields),
  });
  if (read === undefined || read.frames === null)
    throw new TypeError(`Sequence step "${name}" is not a motion`);
  return read;
}

/** The reading of each step of a sequence, read once when it is bound. */
function readingsOf(ref: SequenceRef): Readonly<Record<string, MotionReading>> {
  return Object.fromEntries(
    Object.entries(ref.spec.steps).map(([name, step]) => [
      name,
      readingOf(name, step),
    ]),
  );
}

/** A validator issue, `/spec/<path>: <code>`, as an issue of the sequence at the path of its step. */
function issueOf(issue: string, base: string): Issue {
  const [, path, code] = /^(\/spec[^:]*): ([a-z_-]+)/.exec(issue) ?? [
    '',
    '/spec',
    'type',
  ];
  return {
    path: path.replace(/^\/spec/, base),
    code: code as MotionValidationCode,
  };
}

/** Whether a sequence nested between the element and the root owns the element. */
function ownedByNested(element: HTMLElement, root: HTMLElement): boolean {
  for (
    let ancestor = element.parentElement;
    ancestor && ancestor !== root;
    ancestor = ancestor.parentElement
  ) {
    const names = (ancestor.getAttribute('data-motion') ?? '').split(/\s+/);
    if (names.some((name) => resolveSequence(name) !== undefined)) return true;
  }
  return false;
}

/** The elements of each step, in document order: the descendants of the root that carry the step, minus those a nested sequence owns. */
function membersOf(
  root: HTMLElement,
  names: readonly string[],
): Map<string, HTMLElement[]> {
  const members = new Map<string, HTMLElement[]>(
    names.map((name): [string, HTMLElement[]] => [name, []]),
  );
  for (const element of root.querySelectorAll<HTMLElement>(
    '[data-motion-step]',
  )) {
    const list = members.get(element.getAttribute('data-motion-step') ?? '');
    if (list && !ownedByNested(element, root)) list.push(element);
  }
  return members;
}

/**
 * When a step starts: with the step it names; after the previous step starts for a token; else when everything
 * before it has ended, which is the latest end of the steps before. The step of a token is multiplied by the motion scale,
 * as the durations are.
 */
function startOf(
  step: Readonly<SequenceStep>,
  index: number,
  names: readonly string[],
  starts: readonly number[],
  ends: readonly number[],
  style: CSSStyleDeclaration,
): number {
  const previous = index - 1;
  const at = step.at;
  if (at === undefined) return Math.max(0, ...ends);
  const token = tokenOf(at);
  if (token !== undefined)
    return (
      (previous >= 0 ? starts[previous] : 0) +
      staggerStep(style, token) * timeScaleIn(style)
    );
  const earlier = names.indexOf(at);
  return earlier >= 0 && earlier < index
    ? starts[earlier]
    : Math.max(0, ...ends);
}

/** The delay of each element of a cascade within its step: its visual rank times the step of the token, capped, both multiplied by the motion scale. */
function cascadeOf(
  elements: HTMLElement[],
  stagger: Token,
  origin: NonNullable<SequenceStep['origin']>,
  style: CSSStyleDeclaration,
): number[] {
  const ranks = visualRanks(
    elements.map((element) => element.getBoundingClientRect()),
    origin,
  );
  const scale = timeScaleIn(style);
  const interval = staggerStep(style, stagger) * scale;
  const cap = staggerCap(style) * scale;
  return ranks.map((rank) => staggerDelay(rank, interval, cap));
}

/** What a binding plays with: its owner, the hold each waiting element is in, the reading of each step, and the elements it has claimed. */
interface Playing {
  readonly owner: object;
  readonly holds: Map<HTMLElement, HeldClaim>;
  readonly readings: Readonly<Record<string, MotionReading>>;
  readonly claimed: Set<HTMLElement>;
}

/**
 * The listeners of a step's play: none. A step is not a play of a trigger, so it sends no `motion-start` or `motion-end`; a
 * sequence's events come with its surface, which is not part of this model yet.
 */
const SILENT: ClaimListeners = {};

/** Releases the hold an element waited in, now that its step plays: the play of the step has replaced it. */
function releaseHold(playing: Playing, element: HTMLElement): void {
  playing.holds.get(element)?.release();
  playing.holds.delete(element);
}

/**
 * Start every element of the sequence on the timeline of its steps, and return one handle for all of them. Each
 * element is played with its own delay; a step ends when its last element ends, and a step without `at` starts when
 * everything before it has ended. Under reduced motion every delay is 0.
 */
function playTimeline(
  root: HTMLElement,
  ref: SequenceRef,
  runtime: MotionRuntime,
  playing: Playing,
): MotionHandle {
  const steps = ref.spec.steps;
  const names = Object.keys(steps);
  const members = membersOf(root, names);
  const style = (root.ownerDocument.defaultView ?? window).getComputedStyle(
    root,
  );
  const reduced = runtime.policy.reduced;
  const starts: number[] = [];
  const ends: number[] = [];
  const handles: MotionHandle[] = [];
  names.forEach((name, index) => {
    const step = steps[name];
    const start = reduced
      ? 0
      : startOf(step, index, names, starts, ends, style);
    const elements = members.get(name) ?? [];
    const stagger = step.stagger;
    const offsets =
      reduced || stagger === undefined
        ? elements.map(() => 0)
        : cascadeOf(elements, stagger, step.origin ?? 'first', style);
    let end = start;
    elements.forEach((element, position) => {
      playing.claimed.add(element);
      const handle = playManual(
        {
          element,
          claims: claimsOf(element),
          delay: start + offsets[position],
          events: SILENT,
        },
        playing.owner,
        playing.readings[name],
        'release',
      );
      releaseHold(playing, element);
      handles.push(handle);
      end = Math.max(end, endOf(handle));
    });
    starts.push(start);
    ends.push(end);
  });
  return composeHandles(handles);
}

/**
 * Bind a sequence to a root: `appear` plays when bound unless `settled`, `reveal` when the root enters the view.
 * @param root - The element whose `data-motion-step` children play the steps.
 * @param source - A sequence definition, or the name of a defined sequence.
 * @param options - `settled` binds an appear sequence without playing it; `development` is accepted and not read: a step's reports are the registry's, made in a development build.
 * @returns The binding: one `handle` for the whole choreography, `play`, `destroy`.
 */
export function sequence(
  root: HTMLElement,
  source: SequenceRef | string,
  options: { settled?: boolean; development?: boolean } = {},
): SequenceBinding {
  const found = typeof source === 'string' ? resolveSequence(source) : source;
  if (!found) throw new Error(`Unknown sequence "${source}"`);
  const ref: SequenceRef = found;
  getSequence(root)?.destroy();
  const runtime = getMotionRuntime();
  const releaseRuntime = retainMotionRuntime(runtime);
  const steps = ref.spec.steps;
  const names = Object.keys(steps);
  const reveal = ref.spec.verb === 'reveal';
  const playing: Playing = {
    owner: {},
    holds: new Map(),
    readings: readingsOf(ref),
    claimed: new Set(),
  };
  let current: MotionHandle | null = null;
  let destroyed = false;
  let initial = true;
  let revealed = false;
  let watching = true;
  let unwatch: (() => void) | undefined;
  // Under reduced motion, a sequence that runs jumps to its end, as a reveal or a presence motion does.
  const stopPolicy = runtime.policy.subscribe(() => {
    if (current && runtime.policy.reduced) seekToEnd(current);
  });

  function stopWatching() {
    watching = false;
    unwatch?.();
    unwatch = undefined;
  }

  /** Every element waits in the first frame of its step, out of sight: a hold of the registry, released when its step plays. */
  function holdFirstFrames() {
    for (const [name, elements] of membersOf(root, names)) {
      const frame = playing.readings[name].frames[0];
      for (const element of elements) {
        if (playing.holds.has(element)) continue;
        playing.claimed.add(element);
        const source = sourceOf(
          'sequence',
          BUILT_IN_FACTS.manual.level,
          playing.owner,
          undefined,
        );
        playing.holds.set(
          element,
          claimsOf(element).hold(source, [frame], AT_ONCE_PLAN, {
            atOnce: channelsOf([frame]),
          }),
        );
      }
    }
  }

  /** Cancel what runs, then play the whole sequence from its start. */
  function run(): MotionHandle {
    const previous = current;
    current = null;
    previous?.cancel();
    current = playTimeline(root, ref, runtime, playing);
    return current;
  }

  function markRevealed() {
    revealed = true;
    stopWatching();
  }

  function onView(inView: boolean) {
    if (destroyed) return;
    if (initial) {
      initial = false;
      // Content in view stays in its natural state; content out of view waits in its first frames.
      if (inView) markRevealed();
      else holdFirstFrames();
      return;
    }
    if (inView && !revealed) {
      markRevealed();
      run();
    }
  }

  if (reveal) {
    const stop = watchView(root, 'block', onView);
    if (watching) unwatch = stop;
    else stop();
  } else if (!options.settled) {
    run();
  }

  const binding: SequenceBinding = {
    get handle() {
      return current;
    },
    play() {
      if (destroyed) return settledHandle();
      if (reveal) {
        holdFirstFrames();
        markRevealed();
      }
      return run();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopPolicy();
      stopWatching();
      current?.cancel();
      current = null;
      for (const element of playing.claimed)
        claimsOf(element).forget(playing.owner);
      playing.holds.clear();
      if (bindings.get(root) === binding) bindings.delete(root);
      releaseRuntime();
    },
  };
  bindings.set(root, binding);
  return binding;
}

// Once this module has evaluated, the scanner binds sequences at once, without loading it again.
provideSequences({ sequence, getSequence });
