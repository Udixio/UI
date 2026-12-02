// The facade of `attach`, in the core: the types a caller writes, the record of what was asked, and the call that loads the engine.
// What an attachment binds lives in the engine entry (`attachment.ts`), so that the core stays without it. An attachment made
// before the engine lands binds when it lands, with no entry (spec §3.7).
import type { ClaimRegistry } from './claims.js';
import { cancelledHandle, deferredHandle } from './compose.js';
import type { MotionElement, MotionHandle } from './contract.js';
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
import {
  driversModule,
  engineModule,
  loadDrivers,
  loadEngine,
  loadStates,
  statesModule,
  whenEngine,
  type EngineApi,
} from './feature-loader.js';
import { holdAbsent, type InertHold } from './presence-state.js';
import type { ReducedCause } from './reduced-form.js';
import { BUILT_IN_TRIGGERS } from './built-in-triggers.js';

/** A trigger's value: a motion, or a motion with the options of its trigger. */
export type Of<O> = MotionSource | ({ motion: MotionSource } & O);

/** The options of the presence trigger. */
export interface PresenceOptions {
  /** Whether attaching a present element plays its entry: true by default, false for content painted before it was attached. A presence an update adds plays no entry. */
  enterOnAttach?: boolean;
  /** Where focus goes when the element exits with focus inside it: an element, or a function read when the exit starts. */
  restoreFocus?: Element | (() => Element | null | undefined);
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

/** The triggers of an attachment, each by name: the built-in ones, and the defined ones under `triggers`. */
export interface Triggers {
  /** The presence of the element: its entry when it is shown, its exit when it is hidden. */
  presence?:
    | MotionSource
    | ({
        enter?: MotionSource;
        exit?: MotionSource | 'none';
      } & PresenceOptions);
  /** The pointer over the element. */
  hover?: Of<{}>;
  /** The press on the element. */
  press?: Of<{}>;
  /** The progress of a scroll over the element, or over its container. */
  scroll?: Of<ScrollOptions>;
  /** The triggers defined with `defineTrigger`, by name. */
  triggers?: Readonly<Record<string, Of<Record<string, unknown>>>>;
}

/** The values that change a presence, apart from its triggers. */
export interface Live {
  /** Whether the element is present: a change plays its entry or its exit. */
  present?: boolean;
}

/** What an attachment is given: its triggers, and whether the element is present. */
export type Attached = Triggers & Live;

/** The options of an attachment. */
export interface AttachOptions {
  /** Whether to report in development. Default: the development checks of the build. */
  development?: boolean;
  /** Whether the element has no box: its claims go to its box (`motionBox`). */
  boxless?: boolean;
}

/** A binding of one trigger of an attachment: its contract, what played last, and whether it is active. */
export interface Binding {
  /** The name of the trigger. */
  readonly trigger: string;
  /** The contract the trigger is written on. */
  readonly contract: 'event' | 'state' | 'driver';
  /** The handle of what plays or played last; null before the first play, and always for a driver. */
  readonly handle: MotionHandle | null;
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

/** What `attach` returns: the handle of one element's triggers, which the caller updates and detaches. */
export interface Attachment {
  /** New values: a trigger whose value changed (by content) is attached again; the others are kept. A trigger whose value is `undefined` or `null` binds nothing. */
  update(what: Attached): void;
  /** Show or hide the element; resolves when the entry or the exit has ended. Never rejects. */
  setPresent(present: boolean): Promise<'finished' | 'cancelled'>;
  /**
   * Plays a motion now, as an event of level 8: the manual play. Before the engine lands, it plays when the engine does. A motion with
   * nothing to play, unread or invalid, gives a cancelled handle.
   */
  play(what: MotionSource, options?: ManualPlayOptions): MotionHandle;
  /** The binding of a trigger of this attachment, once its trigger is bound, which may be after its entry has loaded; undefined until then. */
  binding(trigger: string): Binding | undefined;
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
  /** The option of the trigger with this key, read as it is now: a function option gives the latest function. */
  option<T>(key: string): T | undefined;
  /** The claims of the box. */
  readonly claims: ClaimRegistry;
  /** Why the motion is reduced now, or null when it is not. */
  reducedCause(): ReducedCause | null;
  /** Calls `listener` after each change of the reduced state; returns the function that stops it. */
  onReducedChange(listener: () => void): () => void;
  /** Whether the development checks are on for this attachment. */
  readonly development: boolean;
}

/** What the presence trigger reads of its attachment, beyond what every trigger reads: whether it is present, and whether it enters on attach. */
export interface PresenceRuntime extends TriggerRuntime {
  /** Whether the attachment is present, read as it is when it is used: true unless it was given `present: false`. */
  present(): boolean;
  /** Whether an element attached present plays its entry: its `enterOnAttach` option, and false when it is content painted before it was attached. */
  readonly enterOnAttach: boolean;
}

/** A trigger once it is attached: the binding it exposes, and what it does when its attachment changes or ends. */
export interface TriggerBinding {
  /** The binding of the trigger, as `getBinding` returns it. */
  readonly binding: Binding;
  /** Called when the attachment changes and the trigger stays: the runtime to act with from now on. */
  update(runtime: TriggerRuntime): void;
  /** Shows or hides the element, for a presence. */
  setPresent?(present: boolean): Promise<'finished' | 'cancelled'>;
  /** Stops the trigger as an update removes it: it stops watching, and its claims go back with their return. */
  release(): void;
  /** Stops the trigger: its watchers stop, and its claims end at once. */
  detach(): void;
}

/** What the facade gives the engine to bind an attachment: its element, the attachment that owns its claims, and what it was given. */
export interface AttachmentRecord {
  readonly element: MotionElement;
  readonly owner: Attachment;
  readonly description: Attached;
  readonly options: AttachOptions;
  /** Whether the engine landed after the attachment was made: its element is then content painted before it was attached (spec §3.7). */
  readonly arrivedLate: boolean;
  /** The hold of an element attached absent before the engine landed: its presence releases it when it binds, or once it is shown. */
  readonly absent?: InertHold;
}

/** An attachment the engine has bound: the facade forwards its calls to it. */
export interface BoundAttachment {
  update(what: Attached): void;
  setPresent(present: boolean): Promise<'finished' | 'cancelled'>;
  binding(trigger: string): Binding | undefined;
  play(what: MotionSource, options?: ManualPlayOptions): MotionHandle;
  detach(): void;
}

/** What the facade keeps of an attachment: what it was given, and the engine's binding once it has one. */
interface Made {
  readonly element: MotionElement;
  readonly options: AttachOptions;
  description: Attached;
  bound: BoundAttachment | undefined;
  detached: boolean;
  /** The hold of an element attached absent before the engine landed: it gives way to the engine's hold when the engine binds. */
  absent: InertHold | undefined;
  /** The plays made before the engine bound the attachment, in order. */
  playsWaiting: PlayWaiting[];
  /** The last `setPresent` call made before the engine bound the attachment: it applies then, and the call it superseded is cancelled. */
  presenceWaiting:
    | {
        readonly present: boolean;
        readonly resolve: (result: 'finished' | 'cancelled') => void;
      }
    | undefined;
}

/** A play made before the engine landed: it plays when the engine binds its attachment, unless it is cancelled first. */
interface PlayWaiting {
  readonly what: MotionSource;
  readonly options: ManualPlayOptions | undefined;
  readonly waiting: ReturnType<typeof deferredHandle>;
}

/** The attachments of each element, in the order they were made. */
const byElement = new WeakMap<Element, Attachment[]>();

/** The record of each attachment made, by the attachment: `triggerNamesOf` reads what it was asked for from it. */
const madeOf = new WeakMap<Attachment, Made>();

/** The names the engine neither binds nor takes under `triggers`: the built-in triggers, which are keys of an attachment, and `manual`. */
const RESERVED_UNDER_TRIGGERS: ReadonlySet<string> = new Set<string>([
  ...BUILT_IN_TRIGGERS,
  'manual',
]);

/** The attachments made before the engine landed, in order, with the handle each one returned. */
const pending: Array<{ readonly made: Made; readonly owner: Attachment }> = [];

/** The load of the engine, started by the first attachment made before it landed. */
let engineLoad: Promise<void> | undefined;

/** Whether the attachments made before the engine landed wait for it: they bind as it evaluates, whichever load brings it in. */
let pendingWaits = false;

/**
 * Attach the triggers of an element: each trigger plays its motion as its contract says. The engine loads at the first call, the
 * states entry at the first hover or press, and the drivers entry at the first scroll; an attachment made before the engine lands
 * binds then, and until then the element is what the stylesheet makes it. A trigger whose value is `undefined` or `null` binds
 * nothing, and development does not report it.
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
    absent: undefined,
    presenceWaiting: undefined,
    playsWaiting: [],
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
      syncKinds(
        element,
        owner,
        description,
        made.options.development ?? isMotionDevelopment(),
      );
      // An entry is asked for when an update adds a trigger that needs it: an update that keeps the trigger asks for nothing.
      if (usesStates(description) && !usesStates(before))
        awaitEntry('states', statesModule, loadStates);
      if (usesDrivers(description) && !usesDrivers(before))
        awaitEntry('drivers', driversModule, loadDrivers);
      releaseAbsentWhenShown(made);
    },
    setPresent(present) {
      if (made.detached) return Promise.resolve('cancelled');
      made.description = { ...made.description, present };
      if (made.bound !== undefined) return made.bound.setPresent(present);
      releaseAbsentWhenShown(made);
      made.presenceWaiting?.resolve('cancelled');
      return new Promise<'finished' | 'cancelled'>((resolve) => {
        made.presenceWaiting = { present, resolve };
      });
    },
    play(what, options) {
      if (made.detached) return cancelledHandle();
      if (made.bound !== undefined) return made.bound.play(what, options);
      // Before the engine lands, the play waits for it, and plays when the engine binds this attachment (spec `3.7).
      const waiting = deferredHandle();
      made.playsWaiting.push({ what, options, waiting });
      return waiting.handle;
    },
    binding: (trigger) => made.bound?.binding(trigger),
    detach() {
      if (made.detached) return;
      made.detached = true;
      removeAttachment(element, owner);
      syncKinds(element, owner, {}, false);
      made.absent?.release();
      made.absent = undefined;
      made.presenceWaiting?.resolve('cancelled');
      made.presenceWaiting = undefined;
      made.bound?.detach();
      made.bound = undefined;
      for (const play of made.playsWaiting.splice(0))
        play.waiting.handle.cancel();
    },
  };
  madeOf.set(owner, made);
  byElement.set(element, [...(byElement.get(element) ?? []), owner]);
  syncKinds(
    element,
    owner,
    given,
    options.development ?? isMotionDevelopment(),
  );
  if (usesStates(given)) awaitEntry('states', statesModule, loadStates);
  if (usesDrivers(given)) awaitEntry('drivers', driversModule, loadDrivers);
  const engine = engineModule();
  if (engine === undefined) {
    // Absent before the engine lands: its phase and `inert` are set now, and its exit's last keyframe when the engine binds (spec §3.7).
    if (given.present === false && given.presence !== undefined)
      made.absent = holdAbsent(
        element,
        restoreFocusOf(given.presence),
        options.development ?? isMotionDevelopment(),
      );
    pending.push({ made, owner });
    awaitEngine();
    return owner;
  }
  // The attachments made before the engine landed bind first: the first attachment to hold a trigger name keeps it.
  bindPending();
  try {
    bindNow(made, owner, engine, false);
  } catch (error) {
    removeAttachment(element, owner);
    syncKinds(element, owner, {}, false);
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
 * the order of the core's list, then the defined ones in key order. Empty once it is detached. It answers before the engine has landed, and
 * it names what was asked, where the engine's view names what it has bound (spec §3.3).
 * @param attachment - The attachment that `attach` returned.
 * @returns The names of its triggers.
 */
export function triggerNamesOf(attachment: Attachment): readonly string[] {
  const made = madeOf.get(attachment);
  if (made === undefined || made.detached) return [];
  const what = made.description;
  const builtIn = BUILT_IN_TRIGGERS.filter((name) => what[name] !== undefined);
  const defined = Object.entries(what.triggers ?? {})
    .filter(
      ([name, value]) =>
        value !== undefined && !RESERVED_UNDER_TRIGGERS.has(name),
    )
    .map(([name]) => name);
  return [...builtIn, ...defined];
}

/**
 * The binding of a trigger on an element, looked through every attachment of the element.
 * @param element - The element.
 * @param trigger - The name of the trigger: a built-in one, or a defined one.
 * @returns The binding, or undefined when no attachment of the element attaches that trigger.
 */
export function getBinding(
  element: Element,
  trigger: string,
): Binding | undefined {
  for (const attachment of byElement.get(element) ?? []) {
    const binding = attachment.binding(trigger);
    if (binding !== undefined) return binding;
  }
  return undefined;
}

/**
 * Before the engine lands, the hold of an element attached absent gives way once the element is shown, or once it has no presence: the
 * element is then what the stylesheet makes it (spec §3.7).
 * @param made - The attachment.
 */
function releaseAbsentWhenShown(made: Made): void {
  if (made.absent === undefined) return;
  if (
    made.description.presence !== undefined &&
    made.description.present === false
  )
    return;
  made.absent.release();
  made.absent = undefined;
}

/** The `restoreFocus` option of a presence given in its object form: the other forms have none. */
function restoreFocusOf(
  presence: NonNullable<Triggers['presence']>,
): PresenceOptions['restoreFocus'] {
  return typeof presence === 'object'
    ? (presence as PresenceOptions).restoreFocus
    : undefined;
}

/** Removes an attachment from its element's list. */
function removeAttachment(element: Element, owner: Attachment): void {
  const list = byElement.get(element);
  if (list === undefined) return;
  const index = list.indexOf(owner);
  if (index >= 0) list.splice(index, 1);
  const waiting = pending.findIndex((entry) => entry.owner === owner);
  if (waiting >= 0) pending.splice(waiting, 1);
}

/**
 * Records the kinds that the presence and the scroll of an attachment take on its element (spec §5.1), as its description gives them now:
 * the first attachment that takes a kind keeps it, and a legacy binding of that kind that is already bound is destroyed. An empty
 * description gives back what the attachment took. With no owner, the kinds the scanner read from the markup are replaced.
 * @param element - The element.
 * @param owner - The attachment, or undefined for the scanner's reading.
 * @param what - Its description.
 * @param development - Whether to report the legacy binding destroyed.
 */
function syncKinds(
  element: Element,
  owner: Attachment | undefined,
  what: Attached,
  development: boolean,
): void {
  const kinds = takenKinds.get(element) ?? new Map<MotionKind, TakenKind>();
  takenKinds.set(element, kinds);
  for (const [kind, taken] of kinds)
    if (taken.owner === owner) kinds.delete(kind);
  const wanted: [MotionKind, TakenKind][] = [];
  if (what.presence !== undefined)
    wanted.push([
      'presence',
      {
        owner,
        trigger: 'presence',
        motion: motionNameOf(entryOf(what.presence)),
      },
    ]);
  if (what.scroll !== undefined)
    wanted.push([
      'view',
      { owner, trigger: 'scroll', motion: motionNameOf(motionOf(what.scroll)) },
    ]);
  for (const [kind, taken] of wanted) {
    // A kind an attachment holds is kept; one the scanner read from the markup is taken over.
    if (kinds.get(kind)?.owner !== undefined) continue;
    kinds.set(kind, taken);
    destroyLegacy(element, kind, taken, development);
  }
}

/**
 * Records, at sight, the kinds that the starting attributes of an element take (spec §3.10). The scanner calls it before it binds the
 * element's `data-motion` list, so that a legacy presence or scrub of the same kind is refused by the record, whatever the order of the
 * attributes; a legacy one already bound is destroyed. The attachment takes these kinds over when it is made. With an empty description,
 * it removes the kinds the scanner read.
 * @param element - The element.
 * @param starting - The presence and the scroll that the starting attributes give, as `attach` takes them.
 * @param development - Whether to report the legacy binding destroyed.
 */
export function markupKinds(
  element: Element,
  starting: Attached,
  development: boolean,
): void {
  if (takenKinds.has(element) || Object.keys(starting).length > 0)
    syncKinds(element, undefined, starting, development);
}

/** The source of a presence's entry: the presence itself, or its `enter` in the object form. */
function entryOf(
  presence: NonNullable<Triggers['presence']>,
): MotionSource | undefined {
  return typeof presence === 'object' &&
    presence !== null &&
    'enter' in presence
    ? presence.enter
    : (presence as MotionSource);
}

/** The source of a scroll's motion: the scroll itself, or its `motion` in the object form. */
function motionOf(scroll: NonNullable<Triggers['scroll']>): MotionSource {
  return typeof scroll === 'object' && scroll !== null && 'motion' in scroll
    ? scroll.motion
    : (scroll as MotionSource);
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

/** Binds an attachment with the engine; a `setPresent` call made before it gets the result of the one that applies. */
function bindNow(
  made: Made,
  owner: Attachment,
  engine: EngineApi,
  arrivedLate: boolean,
): void {
  // The hold of an element attached absent before the engine landed goes to the engine: its presence takes it over when it binds,
  // and keeps it while the presence waits for its motion.
  const absent = made.absent;
  made.absent = undefined;
  try {
    made.bound = engine.bindAttachment({
      element: made.element,
      owner,
      description: made.description,
      options: made.options,
      arrivedLate,
      absent,
    });
  } catch (error) {
    absent?.release();
    throw error;
  }
  const waiting = made.presenceWaiting;
  made.presenceWaiting = undefined;
  if (waiting !== undefined)
    void made.bound.setPresent(waiting.present).then(waiting.resolve);
  for (const play of made.playsWaiting.splice(0)) {
    if (!play.waiting.cancelled)
      play.waiting.resolve(made.bound.play(play.what, play.options));
  }
}

/** Binds the attachments that waited for the engine, in the order they were made. */
function bindPending(): void {
  const engine = engineModule();
  if (engine === undefined) return;
  for (const { made, owner } of pending.splice(0)) {
    if (made.detached) continue;
    try {
      bindNow(made, owner, engine, true);
    } catch (error) {
      console.error(
        '[@udixio/motion] An attachment made before the engine landed could not bind:',
        error,
      );
      for (const play of made.playsWaiting.splice(0))
        play.waiting.handle.cancel();
    }
  }
}

/**
 * Whether an attachment holds a trigger that the states entry binds: a hover or a press.
 * @param what - The triggers of the attachment.
 * @returns Whether the states entry must load for them.
 */
function usesStates(what: Attached): boolean {
  return what.hover !== undefined || what.press !== undefined;
}

/**
 * Whether an attachment holds a trigger that the drivers entry binds: a scroll.
 * @param what - The triggers of the attachment.
 * @returns Whether the drivers entry must load for them.
 */
function usesDrivers(what: Attached): boolean {
  return what.scroll !== undefined;
}

/** The loads in flight of the entries that bind with the engine, by name: an entry loads once, and a failed load is forgotten. */
const entryLoads: Partial<Record<'states' | 'drivers', Promise<void>>> = {};

/**
 * Starts the load of an entry that binds with the engine. The entry loads after the engine: when the engine is what failed,
 * `awaitEngine` reports it and this says nothing; when the entry failed, the warning names it. A failed load is forgotten, so the
 * next attachment that needs the entry tries again, after a short wait.
 * @param name - The name of the entry, for the warning.
 * @param defined - Whether the entry has evaluated.
 * @param load - Loads the entry.
 */
function awaitEntry(
  name: 'states' | 'drivers',
  defined: () => unknown,
  load: () => Promise<void>,
): void {
  if (defined() !== undefined || entryLoads[name] !== undefined) return;
  if (engineModule() === undefined) awaitEngine();
  entryLoads[name] = load().then(undefined, (error: unknown) => {
    entryLoads[name] = undefined;
    if (engineModule() !== undefined && isMotionDevelopment())
      console.warn(
        `[@udixio/motion] The ${name} entry did not load: the triggers it binds stay at rest, and the next attach tries again after a short wait.`,
        error,
      );
  });
}

/**
 * Starts the load of the engine, once: a failed load is reported in development, and the next attachment tries again after a short wait.
 * The attachments made before it bind as the engine entry evaluates, whichever load brings it in, and not when this load settles: a
 * page that sees `engineModule()` defined sees them bound (spec §3.7).
 */
function awaitEngine(): void {
  if (!pendingWaits) {
    pendingWaits = true;
    whenEngine(() => {
      pendingWaits = false;
      bindPending();
    });
  }
  engineLoad ??= loadEngine().then(undefined, (error: unknown) => {
    engineLoad = undefined;
    if (isMotionDevelopment())
      console.warn(
        '[@udixio/motion] The engine did not load: the attachments made before it stay at rest, and the next attach tries again after a short wait.',
        error,
      );
  });
}
