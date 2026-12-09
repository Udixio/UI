// The facade of `attach`, in the core: the types a caller writes, the record of what was asked, and the call that binds it. The
// binding is made in that call, by the engine (`attachment.ts`), which the main entry holds (spec §3.1).
import type { ClaimRegistry } from './claims.js';
import { cancelledHandle } from './compose.js';
import type { LoopHandle, MotionElement, MotionHandle } from './contract.js';
import type {
  MotionKind,
  MotionReading,
  MotionRef,
  MotionSource,
} from './define-motion.js';
import { reportTaken } from './ignored-report.js';
import {
  bindings,
  names,
  takenKinds,
  type TakenKind,
} from './kind-bindings.js';
import { isMotionDevelopment } from './development.js';
import { bindAttachment } from './attachment.js';
import { builtInValueOf } from './attachment-description.js';
import { failedNamesOf } from './attachment-failures.js';
import { hasBuiltInDefinition } from './trigger-definitions.js';
import { parseOf } from './trigger-value.js';
import {
  driversModule,
  loadDrivers,
  loadStates,
  loadText,
  statesModule,
  textModule,
} from './feature-loader.js';
import { reportLoadFailure } from './load-report.js';
import type { ReducedCause } from './reduced-form.js';
import {
  APP_STATE_FACTS,
  APP_STATE_PREFIX,
  BUILT_IN_TRIGGERS,
  type BuiltInTrigger,
  builtInFactsOf,
} from './built-in-triggers.js';
import type { SplitBy } from './text.js';
import type { Timing } from './tokens.js';
import type { ViewAxis } from './viewport.js';

/** A trigger's value: a motion, or a motion with the options of its trigger. */
export type Of<O> = MotionSource | ({ motion: MotionSource } & O);

/** The options of the presence trigger. */
export interface PresenceOptions {
  /** Whether attaching a present element plays its entry: true by default, false for content painted before it was attached. A presence an update adds plays no entry. */
  enterOnAttach?: boolean;
  /** Where focus goes when the element exits with focus inside it: an element, or a function read when the exit starts. */
  restoreFocus?: Element | (() => Element | null | undefined);
  /**
   * What the neighbours of the element do when its exit starts: `keep` (the default) leaves the element in the flow, so that it fades in
   * place; `release` takes it out of the flow as the exit starts, so that its neighbours close the gap while it fades, and puts it back
   * once it is shown again. The parent of the element must be positioned (`position: relative`), since the element keeps its place
   * against it. Under reduced motion the element stays in the flow.
   */
  flow?: 'keep' | 'release';
}

/** A view range: where the element is in the view, by name. */
export type ViewRangeName =
  'cover' | 'contain' | 'entry' | 'exit' | 'entry-crossing' | 'exit-crossing';

/** The options of the scroll trigger that every track takes. */
export interface ScrollCommon {
  /** The scroller the progress reads, when it is not the element's own view. */
  container?: Element;
  /** The axis the scroll runs along: `block` by default. */
  axis?: 'block' | 'inline';
}

/** The options of the scroll trigger: over the element's view, by default; over a container's scroll with `track: 'container'`. */
export type ScrollOptions = ScrollCommon &
  (
    | { track?: 'element'; range?: ViewRangeName | readonly [string, string] }
    | { track: 'container'; range?: 'scroll' | readonly [string, string] }
  );

/** The options of a state trigger: `hover`, `press` and `focus`. */
export interface StateOptions {
  /** Whether the motion holds while the state is active. With `false`, each start of the state plays the motion once, as an event. */
  hold?: boolean;
}

/** The options of the `focus` trigger: a state of keyboard focus on the element. */
export interface FocusOptions extends StateOptions {
  /** Whether focus inside the element counts, not only focus on the element itself. */
  within?: boolean;
}

/** The options of the `change` trigger: a play each time the value it watches changes. */
export interface ChangeOptions {
  /**
   * The value watched: a play each time it changes, none for the first value. A change is one by `Object.is`: `NaN` is the same as `NaN`,
   * `0` and `-0` differ, and an object or an array plays each time it is a new one (the same reference plays nothing). A live option: a
   * new value attaches nothing.
   */
  watch?: unknown;
  /** How a play that starts while another runs goes on: `restart` from its first frame (the default), or `carry` from where it is. */
  interrupt?: 'restart' | 'carry';
  /** What the play leaves when it ends: `release` gives its claims back, `keep` holds the last frame. */
  atEnd?: 'release' | 'keep';
}

/** The options of the `in-view` trigger: a play when the element enters the view. */
export interface InViewOptions {
  /** Whether the play happens only the first time the element enters the view (the default), or each time it does. */
  once?: boolean;
  /** The element the view is read in: the viewport by default. */
  root?: Element;
  /** The margin around the root, as an `IntersectionObserver` takes it. */
  margin?: string;
  /** The part of the element that must be in view, from 0 to 1. */
  amount?: number;
  /** The axis the view is read along: `block` by default. */
  axis?: ViewAxis;
  /** Whether an element already in view when it is attached plays its motion too (true by default). False: it rests there. */
  playWhenVisible?: boolean;
  /** What the play leaves when it ends: `release` gives its claims back, `keep` holds the last frame. */
  atEnd?: 'release' | 'keep';
}

/** The options of the `pointer` trigger: the place of the pointer over an area drives the motion. */
export interface PointerOptions {
  /** The area the pointer moves over: the element itself by default, another element, or the window. */
  area?: Element | 'window';
  /** The axis the place of the pointer is read along: `x` by default. */
  axis?: 'x' | 'y';
}

/**
 * The options of the `loop` trigger: its motion repeats for ever while the loop runs, so the `iterations` and the `alternate` of the
 * motion are not read. A loop takes its motion alone (`loop: 'spin'`), or with `paused`, a live flag that holds the loop while it is
 * `true` (WCAG 2.2.2). It rests while it is out of view and while the tab is hidden. Under reduced motion, under `--udx-motion: none`
 * and at a scale of 0 it shows nothing: its reduced form is `none` (spec §3.3).
 */
export type LoopOptions = Of<{ paused?: boolean }>;

/** The options of the `layout` trigger: the flight of the element when its box moves. */
export interface LayoutOptions {
  /** The timing of the flight, as a motion's timing. */
  timing?: Timing;
  /** A value whose change re-plans the flight: a live option, which attaches nothing again. */
  watch?: unknown;
  /** How a flight that starts while another runs goes on: `carry` from where that one is, or `restart` from its start. */
  interrupt?: 'carry' | 'restart';
}

/** A step of a cascade: how far apart the elements that start together are, from `tight` to `loose`. */
export type StaggerStep = 'tight' | 'normal' | 'loose';

/** The target of an element: its cascade among the elements that start with it, the pieces its event plays go to, and its shared identity. */
export interface Target {
  /** The cascade of the element: a step, and where it starts (`first` by default). */
  stagger?:
    StaggerStep | { step: StaggerStep; origin?: 'first' | 'last' | 'center' };
  /** The pieces the event plays go to: the characters, the words or the lines of the element. */
  split?: SplitBy;
  /** The name the element's layout is shared under: an element that arrives under it flies from where the one that left under it was. */
  shared?: string;
}

/** The triggers of an attachment, each by name: the built-in ones under their key, and the defined ones under `triggers`. */
export interface Triggers {
  /** The presence of the element: its entry when it is shown, its exit when it is hidden. */
  presence?:
    | MotionSource
    | ({
        enter?: MotionSource;
        exit?: MotionSource | 'none';
      } & PresenceOptions);
  /** The pointer over the element: a state, held while it is there. */
  hover?: Of<StateOptions>;
  /** The press on the element: a state, held while it lasts. */
  press?: Of<StateOptions>;
  /** The keyboard focus on the element: a state, held while it lasts. */
  focus?: Of<FocusOptions>;
  /** The app states: each name listed in `state` plays its motion while it is listed. */
  states?: Readonly<Record<string, MotionSource | undefined>>;
  /** The progress of a scroll over the element, or over its container. */
  scroll?: Of<ScrollOptions>;
  /** Each change of the value watched plays the motion. */
  change?: Of<ChangeOptions>;
  /** The element entering the view plays the motion. */
  inView?: Of<InViewOptions>;
  /** The place of the pointer over an area drives the motion. */
  pointer?: Of<PointerOptions>;
  /** The motion repeats for ever while the loop runs: `loop: 'spin'`, or `{ motion, paused }`, see `LoopOptions`. */
  loop?: LoopOptions;
  /** The flight of the element when its box moves: `true`, or with its options. */
  layout?: true | LayoutOptions;
  /** The triggers defined with `defineTrigger`, by name. */
  triggers?: Readonly<Record<string, Of<Record<string, unknown>>>>;
}

/** The values that change apart from the triggers: whether the element is present, and which app states are active. */
export interface Live {
  /** Whether the element is present: a change plays its entry or its exit. */
  present?: boolean;
  /** The app states that are active: a name, or a list of names whose `false`, `null` and `undefined` items are skipped. `null`: none. */
  state?: string | readonly (string | false | null | undefined)[] | null;
}

/** What an attachment is given: its triggers, its target, and the values that change apart from them. */
export type Attached = Triggers & Target & Live;

/** The options of an attachment. */
export interface AttachOptions {
  /** Whether to report in development. Default: the development checks of the build. */
  development?: boolean;
  /** Whether the element has no box: its claims go to its box (`motionBox`). */
  boxless?: boolean;
}

/**
 * The handle a binding of the trigger `K` exposes: a loop's pause and play for `loop`, a motion's handle for the other triggers. A name
 * that is not a literal (`string`) may be any of them, so the handle is either.
 */
export type BindingHandle<K extends string> = string extends K
  ? MotionHandle | LoopHandle
  : K extends 'loop'
    ? LoopHandle
    : MotionHandle;

/** A binding of one trigger of an attachment: its contract, what played last, and whether it is active. */
export interface Binding<K extends string = string> {
  /** The name of the trigger. */
  readonly trigger: K;
  /** The contract the trigger is written on. */
  readonly contract: 'event' | 'state' | 'driver';
  /** The handle of what plays or played last: a motion's, or a loop's pause and play; null before the first play, and for a driver with none. */
  readonly handle: BindingHandle<K> | null;
  /** A state: whether it is active. A presence: whether the element is present. A driver: true. An event: whether its play runs. */
  readonly active: boolean;
  /** Removes this trigger from its attachment: its claims end, and its watchers stop. */
  detach(): void;
}

/** The options of a manual play: what happens to its claims when it ends. */
export interface ManualPlayOptions {
  /** How the play ends: `release` gives its claims back, `keep` holds the last frame. Default: `keep`. */
  atEnd?: 'release' | 'keep';
}

/** A replay of a trigger of an attachment, by its name: `play({ trigger: 'change' })` plays that trigger's motion again, now. */
export interface TriggerReplay {
  /** The name of the trigger: a trigger that replays (such as `change`) plays again; any other name gives a cancelled handle. */
  readonly trigger: string;
}

/** What `attach` returns: the handle of one element's triggers, which the caller updates and detaches. */
export interface Attachment {
  /** New values: a trigger whose value changed (by content) is attached again; the others are kept. A trigger whose value is `undefined` or `null` binds nothing. */
  update(what: Attached): void;
  /** Show or hide the element; resolves when the entry or the exit has ended. Never rejects. */
  setPresent(present: boolean): Promise<'finished' | 'cancelled'>;
  /**
   * Plays a motion now, as an event of level 8: the manual play, in the task of the call. A motion with
   * nothing to play, unread or invalid, gives a cancelled handle.
   */
  play(what: MotionSource, options?: ManualPlayOptions): MotionHandle;
  /**
   * Replays the motion of a trigger that replays, by its name, now: the handle is the registry's, so `reverse()` works on it. Any other
   * name gives a cancelled handle, and development reports it once.
   */
  play(what: TriggerReplay): MotionHandle;
  /** The binding of a trigger of this attachment: undefined when it holds no such trigger, and while the trigger waits for its motion or its entry. */
  binding<K extends string>(trigger: K): Binding<K> | undefined;
  /** Detaches every trigger of this attachment: its claims end, and nothing is left on the element. */
  detach(): void;
}

/** What a trigger reads of its attachment: the element, its box, its motion, its options, and the claims it makes. */
export interface TriggerRuntime {
  /** The name the trigger is attached under. */
  readonly name: string;
  /** The element the trigger watches, which carries its state. */
  readonly element: MotionElement;
  /** The element whose claims the trigger makes: the element itself, or its box when it has none. */
  readonly box: MotionElement;
  /** The motion the trigger plays, read; undefined when it has none. */
  readonly motion: MotionReading | undefined;
  /** The exit of a presence: its motion, or 'none'; absent when it names none (the entry plays backwards), and for the other triggers. */
  readonly exit?: MotionReading | 'none';
  /** The attachment that owns the claims of the trigger: `detach` ends them. */
  readonly owner: Attachment;
  /** The target of the element as the attachment gives it now: its stagger, its split and its shared identity, read as they are now. */
  readonly target: Readonly<Target>;
  /** The rank a state of this trigger holds at its level, read as it is now: a defined state ranks above the app states its attachment holds, so the rank follows their number. */
  readonly rank: number;
  /** The option of the trigger with this key, read as it is now: a function option gives the latest function. */
  option<T>(key: string): T | undefined;
  /** The options of the binding this one replaces, as it read them last, when an update re-attached the trigger; undefined for a first binding. */
  readonly previous?: { option<T>(key: string): T | undefined };
  /** The claims of the box. */
  readonly claims: ClaimRegistry;
  /** Why the motion is reduced now, or null when it is not. */
  reducedCause(): ReducedCause | null;
  /** Calls `listener` after each change of the reduced state; returns the function that stops it. */
  onReducedChange(listener: () => void): () => void;
  /** Whether the development checks are on for this attachment. */
  readonly development: boolean;
}

/** What the presence trigger reads of its attachment, beyond what every trigger reads: whether it is present, and whether it enters or leaves with its exit on attach. */
export interface PresenceRuntime extends TriggerRuntime {
  /** Whether the attachment is present, read as it is when it is used: true unless it was given `present: false`. */
  present(): boolean;
  /**
   * Records that the element was shown by hand, through its `hidden` attribute: the attachment is present from now on, so that a box bound
   * later is bound present too. The presence trigger calls it when it shows the element itself.
   */
  shownByHand(): void;
  /** Whether an element attached present plays its entry: its `enterOnAttach` option, and false when it is content painted before it was attached. */
  readonly enterOnAttach: boolean;
  /**
   * Whether a presence that binds absent leaves with its exit, rather than at once: it waited for its motion, and the element was shown when
   * it was set absent. A presence that starts absent, or binds at once, holds its exit's last keyframe at once.
   */
  readonly exitOnBind: boolean;
}

/** A trigger once it is attached: the binding it exposes, and what it does when its attachment changes or ends. */
export interface TriggerBinding {
  /** The binding of the trigger, as `getBinding` returns it. */
  readonly binding: Binding;
  /** Called when the attachment changes and the trigger stays: the runtime to act with from now on. */
  update(runtime: TriggerRuntime): void;
  /** Shows or hides the element, for a presence. */
  setPresent?(present: boolean): Promise<'finished' | 'cancelled'>;
  /** Plays the motion again now, for a trigger that replays (such as `change`): `play({ trigger })` calls it. */
  replay?(): MotionHandle;
  /** Stops the trigger as an update removes it: it stops watching, and its claims go back with their return. */
  release(): void;
  /** Stops the trigger: its watchers stop, and its claims end at once. */
  detach(): void;
}

/** What the facade gives the engine to bind an attachment: its element, the attachment that owns its claims, what it was given, and how its kinds are refreshed. */
export interface AttachmentRecord {
  readonly element: MotionElement;
  readonly owner: Attachment;
  readonly description: Attached;
  readonly options: AttachOptions;
  /** Takes the attachment's kinds again from its description: the engine calls it when one of its built-in triggers binds, is released or fails. */
  readonly refreshKinds: () => void;
}

/** An attachment the engine has bound: the facade forwards its calls to it. */
export interface BoundAttachment {
  update(what: Attached): void;
  setPresent(present: boolean): Promise<'finished' | 'cancelled'>;
  binding<K extends string>(trigger: K): Binding<K> | undefined;
  play(
    what: MotionSource | TriggerReplay,
    options?: ManualPlayOptions,
  ): MotionHandle;
  detach(): void;
}

/** What the facade keeps of an attachment: what it was given, and the engine's binding, which `attach` makes in its call. */
interface Made {
  readonly element: MotionElement;
  readonly options: AttachOptions;
  description: Attached;
  /** The engine's binding: `attach` sets it in its call, so it is undefined only while that call runs, or after it has thrown. */
  bound: BoundAttachment | undefined;
  detached: boolean;
}

/** The attachments of each element, in the order they were made. */
const byElement = new WeakMap<Element, Attachment[]>();

/** The record of each attachment made, by the attachment: `triggerNamesOf` reads what it was asked for from it. */
const madeOf = new WeakMap<Attachment, Made>();

/**
 * Attach the triggers of an element: each trigger plays its motion as its contract says. The attachment binds in the call that makes it,
 * with the engine of the main entry. The states entry loads at the first hover or press, and the drivers entry at the first scroll: a
 * trigger that needs one binds once it is there. A trigger whose value is `undefined` or `null` binds nothing, and development does not
 * report it. A trigger that fails is contained: `attach` throws nothing for what a trigger does, and the other triggers still bind (spec §4.1).
 * @param element - The element the triggers watch and animate.
 * @param what - The triggers, and whether the element is present.
 * @param options - Whether to report in development, and whether the element has no box.
 * @returns The attachment, to update and detach.
 */
export function attach(
  element: MotionElement,
  what: Attached,
  options: AttachOptions = {},
): Attachment {
  const given = withoutNulls(what);
  const made: Made = {
    element,
    options,
    description: given,
    bound: undefined,
    detached: false,
  };
  const owner: Attachment = {
    update(next) {
      if (made.detached) return;
      const kept = withoutNulls(next);
      const description = {
        ...kept,
        present: kept.present ?? made.description.present,
      };
      // The engine checks the new values first: when it throws, the description is left as it was.
      made.bound?.update(description);
      const before = made.description;
      made.description = description;
      // The kinds follow the description, less the triggers that failed: a trigger that is given again is tried, and takes its kind here.
      const development = made.options.development ?? isMotionDevelopment();
      claimKinds(element, owner, description, development);
      // An entry is asked for when an update adds a trigger that needs it: an update that keeps the trigger asks for nothing.
      const asked = modulesOf(before);
      for (const name of modulesOf(description))
        if (!asked.has(name)) awaitEntry(name, development);
      if (description.split !== undefined) awaitText(development);
    },
    setPresent(present) {
      if (made.detached) return Promise.resolve('cancelled');
      made.description = { ...made.description, present };
      return made.bound?.setPresent(present) ?? Promise.resolve('cancelled');
    },
    play(what: MotionSource | TriggerReplay, options?: ManualPlayOptions) {
      if (made.detached) return cancelledHandle();
      return made.bound?.play(what, options) ?? cancelledHandle();
    },
    binding: (trigger) => made.bound?.binding(trigger),
    detach() {
      if (made.detached) return;
      made.detached = true;
      removeAttachment(element, owner);
      made.bound?.detach();
      made.bound = undefined;
      releaseKinds(element, owner);
    },
  };
  madeOf.set(owner, made);
  byElement.set(element, [...(byElement.get(element) ?? []), owner]);
  // The first attachment of an element takes over the reading of its markup, and claims the kinds its triggers give before they bind: a
  // legacy binding of a kind is refused while its trigger waits for its motion (spec §5.1).
  releaseKinds(element, undefined);
  const development = options.development ?? isMotionDevelopment();
  claimKinds(element, owner, given, development);
  for (const name of modulesOf(given)) awaitEntry(name, development);
  if (given.split !== undefined) awaitText(development);
  try {
    made.bound = bindAttachment({
      element,
      owner,
      description: given,
      options,
      refreshKinds: () => refreshKindsOf(element, owner),
    });
  } catch (error) {
    // A throw leaves no attachment: the owner, which a trigger may still hold, does nothing from now on.
    made.detached = true;
    removeAttachment(element, owner);
    releaseKinds(element, owner);
    throw error;
  }
  return owner;
}

/**
 * The triggers as `attach` and `update` take them: a trigger whose value is `null` is no motion, as `undefined` is, so it is dropped
 * here and nothing downstream reads it. Any other value is kept, and what cannot be played is reported where it is read.
 * @param what - The triggers, as they are given.
 * @returns The triggers, without the `null` values.
 */
function withoutNulls(what: Attached): Attached {
  const given: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(what))
    if (value !== null) given[key] = value;
  const triggers = what.triggers;
  if (triggers !== undefined && triggers !== null)
    given.triggers = Object.fromEntries(
      Object.entries(triggers).filter(([, value]) => value !== null),
    );
  return given as Attached;
}

/**
 * The attachments of an element that are made and not detached, in the order they were made.
 * @param element - The element.
 * @returns The attachments.
 */
export function attachmentsOf(element: Element): readonly Attachment[] {
  return [...(byElement.get(element) ?? [])];
}

/**
 * The names of the triggers an attachment was asked for, as its description stands after the last `update`: the built-in ones first, in
 * the order of the core's list, then the app states, as `state-<name>`, then the defined ones in key order. Empty once it is detached.
 * It names what was asked, where the engine's view names what it has bound (spec §3.3).
 * @param attachment - The attachment that `attach` returned.
 * @returns The names of its triggers.
 */
export function triggerNamesOf(attachment: Attachment): readonly string[] {
  const made = madeOf.get(attachment);
  if (made === undefined || made.detached) return [];
  const what = made.description;
  const builtIn = BUILT_IN_TRIGGERS.filter(
    (name) => builtInValueOf(what, name) !== undefined,
  );
  const defined = Object.entries(what.triggers ?? {})
    .filter(
      ([name, value]) =>
        value !== undefined && builtInFactsOf(name) === undefined,
    )
    .map(([name]) => name);
  const apps = Object.keys(what.states ?? {}).map(
    (name) => APP_STATE_PREFIX + name,
  );
  return [...builtIn, ...apps, ...defined];
}

/**
 * The binding of a trigger on an element, looked through every attachment of the element.
 * @param element - The element.
 * @param trigger - The name of the trigger: a built-in one, or a defined one.
 * @returns The binding, or undefined when no attachment of the element attaches that trigger.
 */
export function getBinding<K extends string>(
  element: Element,
  trigger: K,
): Binding<K> | undefined {
  for (const attachment of byElement.get(element) ?? []) {
    const binding = attachment.binding(trigger);
    if (binding !== undefined) return binding;
  }
  return undefined;
}

/** Removes an attachment from its element's list. */
function removeAttachment(element: Element, owner: Attachment): void {
  const list = byElement.get(element);
  if (list === undefined) return;
  const index = list.indexOf(owner);
  if (index >= 0) list.splice(index, 1);
}

/**
 * Gives back the kinds an attachment takes on an element, or the kinds the scanner read from the markup (`owner` undefined), and returns
 * the record of the element's kinds for the caller to write in.
 * @param element - The element.
 * @param owner - The attachment, or undefined for the scanner's reading.
 * @returns The record of the kinds of the element.
 */
function releaseKinds(
  element: Element,
  owner: Attachment | undefined,
): Map<MotionKind, TakenKind> {
  const kinds = takenKinds.get(element) ?? new Map<MotionKind, TakenKind>();
  takenKinds.set(element, kinds);
  for (const [kind, taken] of kinds)
    if (taken.owner === owner) kinds.delete(kind);
  return kinds;
}

/**
 * The kind a built-in trigger takes, with the record of it, when it takes one: a presence takes `presence`, a scroll takes `view`. The
 * record names the motion the trigger's value gives, for the reports.
 * @param name - The built-in trigger.
 * @param what - The description its value is read from.
 * @param owner - The attachment that takes the kind, or undefined for the scanner's reading.
 * @returns The kind and its record, or undefined when the trigger takes none.
 */
function takenKindOf(
  name: BuiltInTrigger,
  what: Attached,
  owner: Attachment | undefined,
): [MotionKind, TakenKind] | undefined {
  const kind = builtInFactsOf(name)?.kind;
  if (kind === undefined) return undefined;
  const value = builtInValueOf(what, name);
  return [
    kind,
    {
      owner,
      trigger: name,
      motion: motionNameOf(parseOf(name, value).motion),
      kind,
    },
  ];
}

/**
 * Claims, for an attachment, the kinds of the built-in triggers its description gives on its element (spec §5.1). A trigger takes its
 * kind while it is not failed: a waiting trigger refuses a legacy binding of its kind from attach, and a failed one takes none until it is
 * given again. The first attachment that takes a kind keeps it, and a legacy binding of that kind that is already bound is destroyed.
 * @param element - The element.
 * @param owner - The attachment.
 * @param what - Its description, which gives the triggers and the motion names the reports name.
 * @param development - Whether to report the legacy binding destroyed.
 */
function claimKinds(
  element: Element,
  owner: Attachment,
  what: Attached,
  development: boolean,
): void {
  const kinds = releaseKinds(element, owner);
  const failed = failedNamesOf(element, owner);
  for (const name of BUILT_IN_TRIGGERS) {
    if (failed.includes(name)) continue;
    const value = builtInValueOf(what, name);
    if (value === undefined || !hasBuiltInDefinition(name)) continue;
    const taken = takenKindOf(name, what, owner);
    if (taken === undefined) continue;
    const [kind, record] = taken;
    // A kind that another attachment keeps stays with it.
    if (kinds.get(kind)?.owner !== undefined) continue;
    kinds.set(kind, record);
    destroyLegacy(element, kind, record, development);
  }
}

/**
 * Takes the kinds of an attachment again from its description, less the triggers that failed: called when one of its built-in triggers
 * binds, is released or fails, so that each kind is held by the trigger that holds it (spec §5.1). A detached attachment takes none.
 * @param element - The element.
 * @param owner - The attachment whose trigger bound, was released or failed.
 */
function refreshKindsOf(element: MotionElement, owner: Attachment): void {
  const made = madeOf.get(owner);
  if (made === undefined || made.detached) return;
  claimKinds(
    element,
    owner,
    made.description,
    made.options.development ?? isMotionDevelopment(),
  );
}

/**
 * Records, at sight, the kinds that the starting attributes of an element take (spec §3.10). The scanner calls it before it binds the
 * element's `data-motion` list, so that a legacy presence or scrub of the same kind is refused, whatever the order of the attributes; a
 * legacy one already bound is destroyed. The reading stands until the first attachment of the element is made: that attachment takes it
 * over, and claims the kinds of its triggers before they bind. With an empty description, it removes the kinds the scanner read.
 * @param element - The element.
 * @param starting - The presence and the scroll that the starting attributes give, as `attach` takes them.
 * @param development - Whether to report the legacy binding destroyed.
 */
export function markupKinds(
  element: Element,
  starting: Attached,
  development: boolean,
): void {
  // The attachments of an element hold its kinds: the reading of the markup does not stand beside them.
  if ((byElement.get(element)?.length ?? 0) > 0) return;
  const kinds = releaseKinds(element, undefined);
  for (const name of BUILT_IN_TRIGGERS) {
    const value = builtInValueOf(starting, name);
    if (value === undefined || !hasBuiltInDefinition(name)) continue;
    const taken = takenKindOf(name, starting, undefined);
    if (taken === undefined) continue;
    const [kind, record] = taken;
    if (kinds.has(kind)) continue;
    kinds.set(kind, record);
    destroyLegacy(element, kind, record, development);
  }
}

/** The name of a motion source, when it has one: a defined name or a definition. An inline spec has none. */
function motionNameOf(source: MotionSource | undefined): string | undefined {
  if (typeof source === 'string') return source;
  return typeof source === 'object' && source !== null && 'name' in source
    ? (source as MotionRef).name
    : undefined;
}

/**
 * Destroys the legacy binding of a kind that a trigger takes, unless a component reserved the kind: a presence for a presence, a scrub for
 * a scroll (a reveal keeps its own). Development reports it, once per element, naming both.
 * @param element - The element.
 * @param kind - The kind the trigger takes.
 * @param taken - What the trigger takes.
 * @param development - Whether to report.
 */
function destroyLegacy(
  element: Element,
  kind: MotionKind,
  taken: TakenKind,
  development: boolean,
): void {
  const legacy = bindings.get(element)?.get(kind);
  if (
    legacy === undefined ||
    legacy.owner !== undefined ||
    (kind === 'view' && legacy.verb !== 'scrub')
  )
    return;
  const ignored = names.get(legacy) ?? `a ${legacy.verb} spec`;
  legacy.destroy();
  if (development) reportTaken(element, ignored, taken);
}

/** The entries that bind triggers, by name: a trigger of one of them binds once the entry has evaluated. */
type EntryName = 'states' | 'drivers';

/** Each entry: whether it has evaluated (`defined`), and how it loads (`load`). */
const ENTRIES: Readonly<
  Record<
    EntryName,
    { readonly defined: () => unknown; readonly load: () => Promise<void> }
  >
> = {
  states: { defined: statesModule, load: loadStates },
  drivers: { defined: driversModule, load: loadDrivers },
};

/**
 * The entries an attachment needs for the triggers it gives, read from the module of each row: a hover, a press, a focus or an app state
 * needs the states; a scroll, a pointer or a loop needs the drivers.
 * @param what - The description of the attachment.
 * @returns The entries it needs.
 */
function modulesOf(what: Attached): ReadonlySet<EntryName> {
  const modules = new Set<EntryName>();
  for (const name of BUILT_IN_TRIGGERS) {
    const facts = builtInFactsOf(name);
    if (
      facts !== undefined &&
      facts.module !== 'core' &&
      builtInValueOf(what, name) !== undefined
    )
      modules.add(facts.module);
  }
  if (what.states !== undefined) modules.add(APP_STATE_FACTS.module);
  return modules;
}

/** The loads in flight of the entries that bind triggers, by name: an entry loads once, and a failed load is forgotten. */
const entryLoads: Partial<Record<EntryName, Promise<void>>> = {};

/**
 * Starts the load of an entry that binds triggers, unless it has evaluated or is loading. A failed load is forgotten, so the next
 * attachment that needs the entry tries again after a short wait.
 * @param name - The entry.
 * @param development - Whether a failed load is reported: the attachment's `development` option.
 */
function awaitEntry(name: EntryName, development: boolean): void {
  const { defined, load } = ENTRIES[name];
  if (defined() !== undefined || entryLoads[name] !== undefined) return;
  entryLoads[name] = load().then(undefined, (error: unknown) => {
    entryLoads[name] = undefined;
    if (development)
      console.warn(
        `[@udixio/motion] The ${name} entry did not load: the triggers it binds stay at rest, and the next attach tries again after a short wait.`,
        error,
      );
  });
}

/**
 * Starts the load of the text entry for an attachment that splits its text: the pieces of a split motion need it, and the entry loads
 * once. A failed load is reported in development, once per page; the element then plays whole, as the play that needs the text does.
 * @param development - Whether a failed load is reported: the attachment's `development` option.
 */
function awaitText(development: boolean): void {
  if (textModule() !== undefined) return;
  void loadText().then(undefined, (error: unknown) => {
    if (development) reportLoadFailure('text', error);
  });
}
