// The target of an event play (spec §3.10): where a play of a trigger goes, the element or the pieces of its text, and the delay each
// starts with. The binders of the event triggers and the manual play call it; the registry knows nothing of it. A `stagger` on the
// element cascades the plays of a phase. A `split` sends the plays to the pieces of its text, cascaded at `tight`, or at the
// stagger of the element: the element is then not ordered among its siblings. While the text entry loads, the first keyframe of the
// motion is held on the element, and a failed load plays the element whole. A state or a driver moves the element whole: it never comes
// here.
import type { Target } from './attach.js';
import { reportOnce } from './binders/shared.js';
import { BUILT_IN_FACTS } from './built-in-triggers.js';
import { claimsOf, type ClaimListeners, type ClaimRegistry } from './claims.js';
import { composeHandles, deferredHandle } from './compose.js';
import type { MotionElement, MotionHandle } from './contract.js';
import type { MotionReading } from './define-motion.js';
import { loadText, textModule, type TextApi } from './feature-loader.js';
import { isHtmlElement } from './html-element.js';
import { channelsOf } from './keyframes.js';
import { reportLoadFailure } from './load-report.js';
import {
  partsEventsOf,
  playManual,
  sourceOf,
  type PlayTarget,
} from './manual-play.js';
import type { ReducedCause } from './reduced-form.js';
import { staggered, staggerGroupOf, type StaggerOptions } from './stagger.js';
import type { SplitBy } from './text.js';
import { AT_ONCE_PLAN } from './timing-plan.js';
import { reportsIn } from './development.js';

/**
 * What a play of a target reads of its trigger: its name, its element and the claims of its box, its owner, its target, the cause that
 * reduces its motion, and whether the development checks are on. The runtime of a trigger has all of them.
 */
export interface TargetRuntime {
  readonly name: string;
  readonly element: MotionElement;
  readonly claims: ClaimRegistry;
  readonly owner: object;
  readonly target: Readonly<Target>;
  reducedCause(): ReducedCause | null;
  readonly development: boolean;
}

/** The motion of a play, and the level of its claims: a split holds the first keyframe of the motion on the element while it loads. */
export interface TargetMotion {
  readonly reading: MotionReading;
  readonly level: number;
}

type Stagger = NonNullable<Target['stagger']>;

/** The attachments that cut the text of each element: the text is put back once the last of them releases it. */
const cutBy = new WeakMap<Element, Set<object>>();

/** The cancels of the plays that wait for the text of each element to load, by the owner that plays them. */
const waitsBy = new WeakMap<Element, Map<object, Set<() => void>>>();

/**
 * The cancels of the plays an owner waits with on an element, made on first use.
 * @param element - The element whose text loads.
 * @param owner - The owner that plays.
 * @returns The set of cancels, which the caller keeps in step with the waits.
 */
function waitsOf(element: Element, owner: object): Set<() => void> {
  let byOwner = waitsBy.get(element);
  if (byOwner === undefined) {
    byOwner = new Map();
    waitsBy.set(element, byOwner);
  }
  let waits = byOwner.get(owner);
  if (waits === undefined) {
    waits = new Set();
    byOwner.set(owner, waits);
  }
  return waits;
}

/**
 * Where a play goes when it is not a piece: the element itself, with no delay.
 * @param runtime - The element and the claims of its box.
 * @returns The target of the element.
 */
export function wholeOf(
  runtime: Pick<TargetRuntime, 'element' | 'claims'>,
): PlayTarget {
  return { element: runtime.element, claims: runtime.claims, delay: 0 };
}

/**
 * Plays an event trigger on the target of its element. The `phase` names the cascade of the element: `enter` or `exit` of a presence,
 * `enter` of an in-view; `undefined` for a play that does not cascade (a change, a manual play). A split sends the play to the pieces of
 * the text, whatever its phase.
 * @param runtime - The trigger, read as it is now.
 * @param phase - The phase of the cascade, or undefined when the play does not cascade on the element.
 * @param motion - The motion the play plays, and the level of its claims.
 * @param play - Plays the motion on one target, with the delay it is given.
 * @returns The handle of the play: a cascade's, or a deferred one while the text entry loads.
 */
export function playOnTarget(
  runtime: TargetRuntime,
  phase: 'enter' | 'exit' | undefined,
  motion: TargetMotion,
  play: (to: PlayTarget) => MotionHandle,
): MotionHandle {
  const { element, target } = runtime;
  if (target.split !== undefined && runtime.reducedCause() === null) {
    if (isHtmlElement(element))
      return onPieces(runtime, element, target.split, phase, motion, play);
    reportOnce(
      element,
      runtime.development,
      'split:svg',
      `[@udixio/motion] split applies to HTML text: the <${element.localName}> plays whole.`,
    );
  }
  if (phase === undefined || target.stagger === undefined)
    return play(wholeOf(runtime));
  return staggered(
    element,
    staggerGroupOf(runtime.name),
    {
      ...cascadeOf(target.stagger),
      reduced: runtime.reducedCause() !== null,
      phase,
    },
    (delay) => play({ ...wholeOf(runtime), delay }),
  );
}

/**
 * The manual play of a reading (`attachment.play`): an event of level 8, on the element or on the pieces of its text.
 * @param runtime - The element and the claims of the attachment, with its target.
 * @param reading - The motion, read.
 * @param atEnd - How the play ends.
 * @returns The handle of the play.
 */
export function playManualOnTarget(
  runtime: TargetRuntime,
  reading: MotionReading,
  atEnd: 'release' | 'keep',
): MotionHandle {
  return playOnTarget(
    runtime,
    undefined,
    { reading, level: BUILT_IN_FACTS.manual.level },
    (to) => playManual(to, runtime.owner, reading, atEnd),
  );
}

/**
 * Ends the cut of an element's text for an owner that detaches: the claims the owner made on each piece are forgotten, and the text is put
 * back once no owner that cut it is left.
 * @param element - The element.
 * @param owner - The owner that detaches.
 */
export function releaseCut(element: MotionElement, owner: object): void {
  // A play still waiting for the text of the element is cancelled: nothing splits after the owner has let go of it.
  const waits = waitsBy.get(element)?.get(owner);
  waitsBy.get(element)?.delete(owner);
  for (const cancel of [...(waits ?? [])]) cancel();
  const split = isHtmlElement(element)
    ? textModule()?.getSplit(element)
    : undefined;
  if (split !== undefined)
    for (const piece of split.pieces) claimsOf(piece).forget(owner);
  const owners = cutBy.get(element);
  if (owners === undefined) return;
  owners.delete(owner);
  if (owners.size > 0) return;
  cutBy.delete(element);
  split?.revert();
}

/**
 * The step and the origin of a cascade: those of the stagger of the element, or `tight` from the first piece when it has none.
 * @param stagger - The stagger of the element, if it has one.
 * @returns The step and the origin.
 */
function cascadeOf(
  stagger: Stagger | undefined,
): Pick<StaggerOptions, 'stagger' | 'origin'> {
  if (stagger === undefined) return { stagger: 'tight', origin: 'first' };
  if (typeof stagger === 'string') return { stagger, origin: 'first' };
  return { stagger: stagger.step, origin: stagger.origin ?? 'first' };
}

/**
 * The plays of an element's pieces, once the text entry is loaded. While it loads, the first keyframe of the motion is held on the
 * element; a failed load plays the element whole, and is reported once in development (ruling 10).
 * @param runtime - The trigger, read as it is now.
 * @param element - The element, which is an HTML element.
 * @param split - What the text is cut into.
 * @param phase - The phase of the cascade, or undefined.
 * @param motion - The motion the play plays, and the level of its claims.
 * @param play - Plays the motion on one target.
 * @returns The handle of the play.
 */
function onPieces(
  runtime: TargetRuntime,
  element: HTMLElement,
  split: SplitBy,
  phase: 'enter' | 'exit' | undefined,
  motion: TargetMotion,
  play: (to: PlayTarget) => MotionHandle,
): MotionHandle {
  const text = textModule();
  if (text !== undefined)
    return cutInto(text, runtime, element, split, phase, play);
  const [frame] = motion.reading.frames;
  const hold =
    frame === undefined
      ? undefined
      : runtime.claims.hold(
          sourceOf(runtime.name, motion.level, runtime.owner, motion.reading, {
            development: runtime.development,
          }),
          [frame],
          AT_ONCE_PLAN,
          { atOnce: channelsOf([frame]) },
        );
  const waits = waitsOf(element, runtime.owner);
  const waiting = deferredHandle(() => {
    hold?.handle.cancel();
    waits.delete(cancelWaiting);
  });
  const cancelWaiting = (): void => waiting.handle.cancel();
  waits.add(cancelWaiting);
  // The hold ends in the call that starts the play: the element never shows its resting values in between.
  const start = (make: () => MotionHandle): void => {
    if (waiting.cancelled) return;
    waits.delete(cancelWaiting);
    hold?.handle.cancel();
    waiting.resolve(make());
  };
  void loadText().then(
    () => {
      const loaded = textModule();
      start(() =>
        loaded === undefined
          ? play(wholeOf(runtime))
          : cutInto(loaded, runtime, element, split, phase, play),
      );
    },
    (error: unknown) => {
      if (reportsIn(runtime.development)) reportLoadFailure('text', error);
      start(() => play(wholeOf(runtime)));
    },
  );
  return waiting.handle;
}

/**
 * Cuts the text of an element into pieces, and plays each one in one cascade: ordered by the stagger of the element, `tight` by default,
 * and the element is not ordered among its siblings. The events of the cascade are the element's.
 * @param text - The text entry.
 * @param runtime - The trigger, read as it is now.
 * @param element - The element, which is an HTML element.
 * @param split - What the text is cut into.
 * @param phase - The phase of the cascade, or undefined.
 * @param play - Plays the motion on one target.
 * @returns The handle of the play.
 */
function cutInto(
  text: TextApi,
  runtime: TargetRuntime,
  element: HTMLElement,
  split: SplitBy,
  phase: 'enter' | 'exit' | undefined,
  play: (to: PlayTarget) => MotionHandle,
): MotionHandle {
  // A reduced motion has no pieces: a cause that came while the text loaded plays the element whole.
  const pieces =
    runtime.reducedCause() === null
      ? text.splitText(element, { by: split })?.pieces
      : undefined;
  if (pieces === undefined || pieces.length === 0)
    return play(wholeOf(runtime));
  cutBy.set(
    element,
    (cutBy.get(element) ?? new Set<object>()).add(runtime.owner),
  );
  const step = phase ?? 'enter';
  const cascade = cascadeOf(runtime.target.stagger);
  const events = cascadeEvents(element, runtime.name, step, pieces.length);
  return composeHandles(
    pieces.map((piece) =>
      staggered(
        piece,
        element,
        { ...cascade, reduced: false, phase: step },
        (delay) =>
          play({ element: piece, claims: claimsOf(piece), delay, events }),
      ),
    ),
  );
}

/**
 * The events of a cascade of pieces, sent on the element: `motion-start` once, when the first piece starts, and `motion-end` once,
 * when the last one has settled.
 * @param element - The element the events are sent on.
 * @param trigger - The trigger the events name.
 * @param phase - The phase the events name.
 * @param count - The number of pieces, each one a play of its own.
 * @returns The listeners the pieces are given.
 */
function cascadeEvents(
  element: MotionElement,
  trigger: string,
  phase: 'enter' | 'exit',
  count: number,
): ClaimListeners {
  const events = partsEventsOf(element, trigger, phase, false, count);
  let started = false;
  return {
    onStart: () => {
      if (started) return;
      started = true;
      events.onStart?.();
    },
    onSettle: events.onSettle,
  };
}
