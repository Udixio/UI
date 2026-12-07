import {
  getMotion,
  hasNoBox,
  listedTarget,
  motion,
  motionBox,
  orderMotions,
  reportSameKind,
  type MotionBinding,
} from './bind.js';
import {
  definedMotions,
  isVerbless,
  kindOf,
  onMotionDefined,
  resolveMotion,
  type MotionKind,
  type MotionRef,
} from './define-motion.js';
import {
  attributesModule,
  gesturesModule,
  loadAttributes,
  loadGestures,
  loadSequences,
  loadValues,
  sequencesModule,
  valuesModule,
  type GestureApi,
  type SequenceApi,
  type ValueApi,
} from './feature-loader.js';
import {
  definedTriggers,
  onTriggerDefined,
  resolveTrigger,
} from './trigger.js';
import {
  attach,
  markupKinds,
  type Attached,
  type Attachment,
} from './attach.js';
import {
  MARKUP_BARE_TRIGGERS,
  MARKUP_TARGETS,
  MARKUP_TRIGGERS,
} from './built-in-triggers.js';
import {
  hasAppStates,
  namesAppStates,
  STATE_ATTRIBUTE,
  STATE_PREFIX,
} from './html-states.js';
import { OLD_PRESENCE_MARKS } from './presence-state.js';
import { restoreTargetOf } from './focus.js';
import type { GestureBinding } from './gesture-binding.js';
import type { MotionElement } from './contract.js';
import { releaseHiddenHold, setPresentByHidden } from './hidden-presence.js';
import { NAME_PATTERN } from './manifest-contract.js';
import {
  onGestureDefined,
  onSequenceDefined,
  onValueDefined,
  resolveGesture,
  resolveSequence,
  resolveValue,
} from './registries.js';
import type { SequenceBinding } from './sequence.js';
import { isHtmlElement } from './svg-fields.js';
import type { ValueBinding } from './value-binding.js';

/** The options of `connectMotion()`. */
export interface ConnectOptions {
  /**
   * The subtree whose `data-motion`, `data-motion-value` and `data-motion-gesture` elements are bound and followed.
   * @defaultValue document
   */
  root?: Document | Element;
  /**
   * Report an unknown name or an invalid attribute on the console; the element is bound once the name is defined.
   * @defaultValue false
   */
  development?: boolean;
}

/** The scanners connected on this page, with their roots: `stopScanning` acts on those that cover a subtree. */
const scanners = new Set<{
  readonly root: Document | Element;
  disconnect(): void;
  suspend(scope: Element): void;
}>();

/**
 * Stop the scanners of the page within `scope`, for `revert`: a scanner rooted inside `scope` is disconnected, and a scanner
 * that covers `scope` stops observing it. A scanner connected afterwards binds it again.
 */
export function stopScanning(scope: Element): void {
  for (const scanner of [...scanners]) {
    if (scope.contains(scanner.root)) scanner.disconnect();
    else if (scanner.root.contains(scope)) scanner.suspend(scope);
  }
}

/** A motion the scanner bound on an element: the name it came from, and its binding. */
type Owned = { name: string; binding: MotionBinding };

/**
 * The triggers whose attribute starts one on a scan: the built-in ones that the markup reads (`MARKUP_TRIGGERS`, the names of the options
 * the attributes entry reads), then `presence-exit`, which alone is a presence (spec §3.10).
 */
export const STARTING_TRIGGERS = /* @__PURE__ */ startingTriggers();

/** The built-in triggers that a scan starts, and the presence exit. */
function startingTriggers() {
  return [...MARKUP_TRIGGERS, 'presence-exit'] as const;
}

/** The attributes the observer watches for the legacy bindings: `data-motion` and its lists, and `hidden`. */
export const LEGACY_ATTRIBUTES = [
  'data-motion',
  'data-motion-shared',
  'data-motion-paused',
  'data-motion-value',
  'data-motion-gesture',
  'data-motion-state',
  'hidden',
] as const;

/** Whether an element can carry motions: an HTML or an SVG element, as its own window knows them. */
function motionable(el: Element): el is MotionElement {
  const view = el.ownerDocument.defaultView ?? window;
  return el instanceof view.HTMLElement || el instanceof view.SVGElement;
}

/** The elements under `node`, the node itself included, that carry `data-motion`, `data-motion-value` or `data-motion-gesture`. */
function scannedElements(node: Node): MotionElement[] {
  const selector = '[data-motion], [data-motion-value], [data-motion-gesture]';
  const within =
    node instanceof Element || node instanceof Document
      ? [...node.querySelectorAll(selector)]
      : [];
  return [
    ...(node instanceof Element && node.matches(selector) ? [node] : []),
    ...within,
  ].filter(motionable);
}

/** The names listed in the `data-motion` of an element, in order. */
function namesOf(el: Element): string[] {
  return (el.getAttribute('data-motion') ?? '').split(/\s+/).filter(Boolean);
}

/** The names listed in the `data-motion-value` of an element, in order. */
function valueNamesOf(el: Element): string[] {
  return (el.getAttribute('data-motion-value') ?? '')
    .split(/\s+/)
    .filter(Boolean);
}

/** The gesture named by the `data-motion-gesture` of an element; an empty attribute names none. */
function gestureNameOf(el: Element): string {
  return (el.getAttribute('data-motion-gesture') ?? '').trim();
}

/**
 * The trimmed value of the trigger attribute `data-motion-<name>` of an element. An old presence mark is no trigger: it reads as empty
 * (spec §3.10).
 */
function triggerValueOf(el: Element, name: string): string {
  const value = (el.getAttribute(`data-motion-${name}`) ?? '').trim();
  return name === 'presence' && OLD_PRESENCE_MARKS.has(value) ? '' : value;
}

/**
 * The presence and the scroll that the starting attributes of an element give, as `attach` takes them: a presence by its entry, or by its
 * exit alone, and a scroll by its motion. Only the kinds are read here: the options are read by the attributes entry.
 */
function startingKindsOf(el: Element): Attached {
  const entry = triggerValueOf(el, 'presence');
  const exit = triggerValueOf(el, 'presence-exit');
  const scroll = triggerValueOf(el, 'scroll');
  return {
    ...(entry !== '' || exit !== '' ? { presence: entry || { exit } } : {}),
    ...(scroll !== '' ? { scroll } : {}),
  };
}

/**
 * Where focus goes when an exit starts with focus inside `el`: the element that `data-motion-restore-focus` selects, looked up in
 * the document when the exit starts. A selector that matches nothing, or an element inside `el`, gives no target; an invalid
 * selector is reported in development.
 */
function restoreFocusOf(
  el: MotionElement,
  development: boolean,
): () => Element | null {
  return restoreTargetOf(el, (message) => {
    if (development) console.error(message);
  });
}

/**
 * The shared identity of an element: its `data-motion-shared`, when it is a kebab-case key. An empty value is no
 * key; an invalid one is reported (in development) and ignored, so that one bad attribute never stops the scan.
 */
function sharedOf(el: Element, development: boolean): string | undefined {
  const value = el.getAttribute('data-motion-shared');
  if (!value) return undefined;
  if (NAME_PATTERN.test(value)) return value;
  if (development) {
    console.error(
      `[@udixio/motion] data-motion-shared="${value}" is not a kebab-case key: the element is bound without a shared identity.`,
    );
  }
  return undefined;
}

/**
 * Bind the `[data-motion]` elements under `root` and keep the bindings in step with the DOM:
 * an insertion plays its entry, a removal destroys, and `data-motion` and `hidden` drive the motion. A change of
 * `data-motion-state` calls play() without a kind: the first listed motion that is not a presence plays (an emphasis
 * replays, a reveal replays from its first frame, a layout compares and moves, a loop resumes). While `data-motion-paused` is set, the loop of the element is paused. An element may
 * list several motions, one per kind: of the names of a kind, the first listed is bound, and the others are ignored (and
 * reported in development). A `data-motion-shared` gives the layout motion of the element a shared
 * identity: it morphs from the place of another element with the same key. A `data-motion-value` binds the named values
 * of the element, each written as a variable there. A `data-motion` name that is a defined sequence binds the sequence
 * on the element; its `data-motion-step` children need no scanning of their own. A `data-motion-gesture` binds the gesture
 * it names on the element. A `data-motion-restore-focus="<selector>"` names the element focus moves to when an exit starts, or a
 * swipe flies out, with focus inside it (a swipe without one sends focus to its next neighbour with the same gesture). The values, the sequences and the gestures are loaded the first time a page meets one of them.
 * A trigger attribute (`data-motion-presence`, `data-motion-hover`, `data-motion-press`, `data-motion-scroll`, or `data-motion-<name>` for a defined
 * trigger, and their options) attaches a trigger to the element. The first one met loads the attributes entry.
 * The returned function disconnects the scanner and destroys its bindings.
 * @param options - The root to scan, and the development reports.
 * @returns A function that disconnects the scanner and destroys its bindings.
 */
export function connectMotion(options: ConnectOptions = {}): () => void {
  const root = options.root ?? document;
  const development = options.development ?? false;
  /** The motions the scanner bound on each element, by kind. */
  const bound = new Map<MotionElement, Map<MotionKind, Owned>>();
  /** The sequences the scanner bound on each element. */
  const boundSequences = new Map<MotionElement, SequenceBinding>();
  const pending = new Map<string, Set<MotionElement>>();
  /** The elements whose `data-motion-state` change waits for a name to be defined: nothing bound could play it yet. */
  const waitingStates = new Set<MotionElement>();
  /** The box each element with no box delegated its motions to when it was bound. */
  const boxes = new Map<MotionElement, MotionElement>();
  /** The values the scanner bound on each element, by name; and the elements waiting for each undefined name. */
  const boundValues = new Map<MotionElement, Map<string, ValueBinding>>();
  const pendingValues = new Map<string, Set<MotionElement>>();
  /** The gesture the scanner bound on each element; and the elements waiting for each undefined gesture name. */
  const boundGestures = new Map<MotionElement, GestureBinding>();
  const pendingGestures = new Map<string, Set<MotionElement>>();
  const reported = new Set<string>();
  const reportedValues = new Set<string>();
  const reportedGestures = new Set<string>();
  /** The SVG elements a layout motion was refused on, warned about once each. */
  const refusedLayouts = new WeakSet<MotionElement>();
  /** The elements a motion without a verb was refused on by `data-motion`, warned about once each. */
  const refusedVerbless = new WeakSet<MotionElement>();
  /** False once the scanner is disconnected: a module that loads after that binds nothing. */
  let live = true;
  /** The subtrees `stopScanning` released: the scanner does not bind inside them. */
  const suspended = new WeakSet<Element>();
  /** The trigger attachments the scanner made, by element: each owns the triggers that the attributes of its element give. */
  const triggerOf = new Map<MotionElement, Attachment>();
  /** The elements waiting for the trigger entry, with whether their entry plays once they are attached. */
  const waitingTriggers = new Map<MotionElement, boolean>();
  /** The defined triggers, by name, with the options each declares. */
  const defined = new Map<string, readonly string[]>();
  /** Where the loads of the triggers stand; `ready` once the attributes entry has landed and the observer watches its exact names. */
  let triggersState: 'idle' | 'loading' | 'ready' = 'idle';
  /** Whether the observer watches the attributes: set by the first call of `watchAttributes`. */
  let watching = false;
  /** The subscription to the engine's trigger definitions, while the scanner is connected. */
  let stopDefined: (() => void) | undefined;
  /** The messages already reported in development, each once. */
  const reportedTriggers = new Set<string>();
  /** The elements whose kinds the scanner read from their starting attributes: the record is theirs until their trigger is forgotten. */
  const marked = new Set<MotionElement>();

  /** Whether `el` is in a subtree that `stopScanning` released, or in one of its ancestors. */
  function suspendedAt(el: Element): boolean {
    for (let node: Element | null = el; node; node = node.parentElement)
      if (suspended.has(node)) return true;
    return false;
  }

  /** Whether `el` is still under the root and not released: a binding for an element that has left it is not made. */
  const current = (el: Element): boolean =>
    live && root.contains(el) && !suspendedAt(el);

  /**
   * Run `task` with a module's functions: now when the module has evaluated, else once the scanner has loaded it. A
   * failed load is reported in development only, and the elements it was for stay as they are.
   */
  function whenLoaded<A>(
    loaded: () => A | undefined,
    load: () => Promise<void>,
    task: (api: A) => void,
    what: string,
  ): void {
    const api = loaded();
    if (api) {
      task(api);
      return;
    }
    load()
      .then(() => {
        const later = loaded();
        if (later && live) task(later);
      })
      .catch((error: unknown) => {
        if (development)
          console.error(
            `[@udixio/motion] The ${what} module failed to load:`,
            error,
          );
      });
  }
  const whenValues = (task: (api: ValueApi) => void) =>
    whenLoaded(valuesModule, loadValues, task, 'values');
  const whenSequences = (task: (api: SequenceApi) => void) =>
    whenLoaded(sequencesModule, loadSequences, task, 'sequences');
  const whenGestures = (task: (api: GestureApi) => void) =>
    whenLoaded(gesturesModule, loadGestures, task, 'gestures');

  /** Bind the names of `el`, in order. A motion wins over a sequence of the same name; an undefined name waits alone. */
  function bind(el: MotionElement, entering: boolean): void {
    // The kinds the starting attributes take are recorded first, so that the list below meets them (spec §3.10).
    sight(el);
    undefer(el);
    if (hasNoBox(el)) boxes.set(el, motionBox(el));
    for (const name of namesOf(el)) {
      const ref = resolveMotion(name);
      if (ref) {
        bindRef(el, ref, entering);
        continue;
      }
      if (resolveSequence(name)) bindSequenceName(el, name, entering);
      else defer(el, name);
    }
    bindValues(el);
    bindGesture(el);
  }

  /**
   * Bind the sequence `name` on `el` once the sequences module is loaded, at once when it is. A motion of that name that
   * is defined by then wins, as it does at bind; an element that no longer carries the name binds nothing.
   */
  function bindSequenceName(
    el: MotionElement,
    name: string,
    entering: boolean,
  ): void {
    // A sequence plays on the steps of an HTML element: an SVG element is left alone.
    if (!isHtmlElement(el)) return;
    whenSequences((api) => {
      if (!current(el) || !namesOf(el).includes(name)) return;
      const ref = resolveMotion(name);
      if (ref) bindRef(el, ref, entering);
      else bindSequence(api, el, name, entering);
    });
  }

  /** Bind the sequence `name` on `el`, unless the scanner already holds a sequence there that is still the registered one. */
  function bindSequence(
    api: SequenceApi,
    el: HTMLElement,
    name: string,
    entering: boolean,
  ): void {
    const ref = resolveSequence(name);
    if (!ref) return;
    const owned = boundSequences.get(el);
    if (owned && api.getSequence(el) === owned) return;
    boundSequences.set(
      el,
      api.sequence(el, ref, { settled: !entering, development }),
    );
  }

  /** Bind the value names of `el`, in order, once the values module is loaded; an element with no value name loads nothing. */
  function bindValues(el: MotionElement): void {
    if (!isHtmlElement(el)) return;
    if (valueNamesOf(el).length === 0) {
      undeferValues(el);
      return;
    }
    whenValues((api) => {
      if (current(el)) bindValueNames(api, el);
    });
  }

  /** Bind the value names of `el`, in order. An undefined name waits alone until it is defined. */
  function bindValueNames(api: ValueApi, el: HTMLElement): void {
    undeferValues(el);
    for (const name of valueNamesOf(el)) {
      if (resolveValue(name)) bindValue(api, el, name);
      else deferValue(el, name);
    }
  }

  /** Bind the value `name` on `el`, unless the scanner already holds it there and it is still the registered one. */
  function bindValue(api: ValueApi, el: HTMLElement, name: string): void {
    const owned = boundValues.get(el)?.get(name);
    if (owned && api.getValue(el, name) === owned) return;
    const binding = api.value(el, name, { development });
    let map = boundValues.get(el);
    if (!map) boundValues.set(el, (map = new Map()));
    map.set(name, binding);
  }

  /** An undefined value name leaves that name untouched until its value is defined. */
  function deferValue(el: MotionElement, name: string): void {
    const waiting = pendingValues.get(name) ?? new Set<MotionElement>();
    pendingValues.set(name, waiting.add(el));
    if (!development || reportedValues.has(name)) return;
    reportedValues.add(name);
    console.error(
      `[@udixio/motion] Unknown value "${name}": it is bound once defineValue defines it.`,
    );
  }

  function undeferValues(el: MotionElement): void {
    for (const [name, waiting] of pendingValues) {
      waiting.delete(el);
      if (waiting.size === 0) pendingValues.delete(name);
    }
  }

  /** Destroy the values the scanner bound on `el`, the ones still registered, and forget the rest. */
  function forgetValues(el: MotionElement): void {
    const api = valuesModule();
    if (isHtmlElement(el)) {
      boundValues.get(el)?.forEach((binding, name) => {
        if (api?.getValue(el, name) === binding) binding.destroy();
      });
    }
    boundValues.delete(el);
    undeferValues(el);
  }

  /**
   * Bind the gesture `data-motion-gesture` names on `el`, once the gestures module is loaded: at once when it is. An
   * element with no gesture name binds nothing, and an undefined name waits until it is defined.
   */
  function bindGesture(el: MotionElement): void {
    const name = gestureNameOf(el);
    if (!name || !isHtmlElement(el)) return;
    whenGestures((api) => {
      if (!current(el) || gestureNameOf(el) !== name) return;
      if (resolveGesture(name)) bindGestureName(api, el, name);
      else deferGesture(el, name);
    });
  }

  /** Bind the gesture `name` on `el`. The element carries one gesture at a time, so this replaces the one there. */
  function bindGestureName(
    api: GestureApi,
    el: HTMLElement,
    name: string,
  ): void {
    undeferGesture(el);
    // The gesture the scanner holds, while it is still the registered one, follows its box by itself: it is kept.
    const owned = boundGestures.get(el);
    if (owned && api.getGesture(el) === owned) return;
    boundGestures.set(
      el,
      api.gesture(el, name, {
        development,
        restoreFocus: restoreFocusOf(el, development),
      }),
    );
  }

  /** An undefined gesture name leaves the element untouched until defineGesture defines it. */
  function deferGesture(el: MotionElement, name: string): void {
    const waiting = pendingGestures.get(name) ?? new Set<MotionElement>();
    pendingGestures.set(name, waiting.add(el));
    if (!development || reportedGestures.has(name)) return;
    reportedGestures.add(name);
    console.error(
      `[@udixio/motion] Unknown gesture "${name}": it is bound once defineGesture defines it.`,
    );
  }

  function undeferGesture(el: MotionElement): void {
    for (const [name, waiting] of pendingGestures) {
      waiting.delete(el);
      if (waiting.size === 0) pendingGestures.delete(name);
    }
  }

  /** Destroy the gesture the scanner bound on `el`, while it is still the registered one, and forget the rest. */
  function forgetGesture(el: MotionElement): void {
    const binding = boundGestures.get(el);
    if (
      binding &&
      isHtmlElement(el) &&
      gesturesModule()?.getGesture(el) === binding
    )
      binding.destroy();
    boundGestures.delete(el);
    undeferGesture(el);
  }

  /**
   * Bind the motion `ref` on `el`. An element carries one motion of each kind: the first name of the kind listed in
   * `data-motion`, whatever the order in which the names are defined. A name listed after the one the scanner bound for its
   * kind is ignored; a name listed before it takes the kind over.
   */
  function bindRef(el: MotionElement, ref: MotionRef, entering: boolean): void {
    if (isVerbless(ref.spec)) {
      if (development && !refusedVerbless.has(el)) {
        refusedVerbless.add(el);
        console.error(
          `[@udixio/motion] "${ref.name}" ignored: a motion without a verb is not bound by data-motion; use data-motion-presence, data-motion-hover, data-motion-press or data-motion-scroll.`,
        );
      }
      return;
    }
    const kind = kindOf(ref.spec.verb);
    if (kind === 'layout' && !isHtmlElement(el)) {
      if (development && !refusedLayouts.has(el)) {
        refusedLayouts.add(el);
        console.error(
          `[@udixio/motion] "${ref.name}" ignored on an SVG element: a layout motion applies to an HTML element.`,
        );
      }
      return;
    }
    const owned = bound.get(el)?.get(kind);
    if (owned && getMotion(el, kind) === owned.binding) {
      const names = namesOf(el);
      const later = names.indexOf(owned.name) <= names.indexOf(ref.name);
      if (development)
        reportSameKind(
          el,
          later ? ref.name : owned.name,
          later ? owned.name : ref.name,
          kind,
        );
      if (later) return;
      owned.binding.destroy();
    }
    const binding = motion(el, ref, {
      present: !el.hasAttribute('hidden'),
      settled: !entering,
      development,
      shared: sharedOf(el, development),
      restoreFocus: restoreFocusOf(el, development),
    });
    let kinds = bound.get(el);
    if (!kinds) bound.set(el, (kinds = new Map()));
    kinds.set(kind, { name: ref.name, binding });
    // A loop bound while the author holds it starts paused, and stays paused until the attribute is removed.
    if (kind === 'loop' && el.hasAttribute('data-motion-paused'))
      binding.pause();
  }

  /** A change of `data-motion-shared` re-binds the layout motion the scanner bound on `el`, under the same name and the new key. */
  function reshare(el: MotionElement): void {
    const owned = bound.get(el)?.get('layout');
    if (!owned || ownBinding(el, 'layout') !== owned.binding) return;
    const ref = resolveMotion(owned.name);
    if (!ref) return;
    owned.binding.destroy();
    bindRef(el, ref, false);
  }

  /** The binding of `kind` that the scanner bound on `el`, while it is still the registered one. */
  function ownBinding(
    el: MotionElement,
    kind: MotionKind,
  ): MotionBinding | undefined {
    const owned = bound.get(el)?.get(kind);
    return owned && getMotion(el, kind) === owned.binding
      ? owned.binding
      : undefined;
  }

  /** An undefined name leaves that name untouched until its motion is defined. */
  function defer(el: MotionElement, name: string): void {
    const waiting = pending.get(name) ?? new Set<MotionElement>();
    pending.set(name, waiting.add(el));
    if (!development || reported.has(name)) return;
    reported.add(name);
    console.error(
      `[@udixio/motion] Unknown motion "${name}". Defined: ${definedMotions().join(', ')}`,
    );
  }

  function undefer(el: MotionElement): void {
    for (const [name, waiting] of pending) {
      waiting.delete(el);
      if (waiting.size === 0) pending.delete(name);
    }
  }

  /**
   * Destroy the bindings the scanner made on an element that left the root, and release what it holds on it.
   * A binding made by hand on the element is not the scanner's, even when it replaced one of the scanner's.
   */
  function forget(el: MotionElement, withGesture = true): void {
    releaseHiddenHold(el);
    for (const kind of bound.get(el)?.keys() ?? [])
      ownBinding(el, kind)?.destroy();
    bound.delete(el);
    const sequenceBinding = boundSequences.get(el);
    if (
      sequenceBinding &&
      isHtmlElement(el) &&
      sequencesModule()?.getSequence(el) === sequenceBinding
    )
      sequenceBinding.destroy();
    boundSequences.delete(el);
    undefer(el);
    waitingStates.delete(el);
    boxes.delete(el);
    forgetValues(el);
    if (withGesture) forgetGesture(el);
  }

  /**
   * Make the presence of an element with a presence motion follow its `hidden` attribute. `hidden` stays the author's
   * attribute: during an exit the element is kept displayed by its natural display, held inline, until the exit ends.
   */
  function syncPresence(el: MotionElement): void {
    const binding = ownBinding(el, 'presence');
    if (!binding) return;
    const wanted = !el.hasAttribute('hidden');
    if (wanted !== binding.present)
      void setPresentByHidden(el, wanted, [binding]);
  }

  /** The bindings the scanner holds on `el`, in the order `data-motion` lists their names. */
  function listedOf(el: MotionElement): (MotionBinding | undefined)[] {
    const owned = [...(bound.get(el) ?? [])];
    return namesOf(el)
      .map((name) => owned.find(([, each]) => each.name === name)?.[0])
      .map((kind) => kind && ownBinding(el, kind));
  }

  /**
   * A `data-motion-state` change calls play() without a kind, as `playListed` does: of the names listed in `data-motion`, the
   * first bound motion that is not a presence plays, else the presence, which plays nothing (see `listedTarget`). When only a
   * presence, or nothing, is bound while a listed name is not defined yet, the play waits: it is asked again when the name is
   * defined, and plays once.
   */
  function replayState(el: MotionElement): void {
    const target = listedTarget(listedOf(el));
    waitingStates.delete(el);
    if (
      (!target || target.kind === 'presence') &&
      namesOf(el).some((name) => pending.get(name)?.has(el))
    )
      waitingStates.add(el);
    else target?.play();
  }

  function observe(records: MutationRecord[]): void {
    for (const record of records) {
      if (record.type === 'childList') {
        // An element with no box follows its box: a new root rendered in place of the old one takes its motions, settled. Its
        // gesture follows the box in the binding itself, which stays the same: only the motions are bound again.
        const host = record.target as MotionElement;
        if (
          boxes.has(host) &&
          current(host) &&
          motionBox(host) !== boxes.get(host)
        ) {
          forget(host, false);
          bind(host, false);
        }
        // A node moved within the root keeps its binding: it is still under root when its removal is read.
        for (const el of Array.from(record.removedNodes).flatMap(
          scannedElements,
        ))
          if (!root.contains(el)) forget(el);
        if (record.removedNodes.length > 0)
          forgetTriggersUnder(Array.from(record.removedNodes));
        for (const el of Array.from(record.addedNodes).flatMap(
          scannedElements,
        )) {
          if (
            current(el) &&
            !bound.has(el) &&
            !boundValues.has(el) &&
            !boundSequences.has(el) &&
            !boundGestures.has(el)
          )
            bind(el, true);
        }
        for (const el of Array.from(record.addedNodes).flatMap(startingUnder))
          trackTrigger(el, true);
        continue;
      }
      const el = record.target;
      if (!(el instanceof Element) || !motionable(el) || !current(el)) continue;
      // An element observed whole carries every attribute: only those the scanner reads are handled.
      if (!readsAttribute(record.attributeName ?? '')) continue;
      if (record.attributeName === 'data-motion') {
        forget(el);
        bind(el, false);
      } else if (record.attributeName === 'data-motion-value') {
        forgetValues(el);
        bindValues(el);
      } else if (record.attributeName === 'data-motion-gesture') {
        forgetGesture(el);
        bindGesture(el);
      } else if (record.attributeName === 'data-motion-state') {
        // Watched whole from its state attribute on, so that a `data-motion-state-<name>` it gains later is seen (spec §3.11).
        watchWhole(el);
        // An element that names app states is read as a trigger, also when `data-motion-state` goes, so that its states are released.
        // Otherwise `data-motion-state` replays the old way (spec §3.3).
        if (namesAppStates(el)) trackTrigger(el, false);
        else replayState(el);
      } else if (record.attributeName === 'data-motion-shared') {
        reshare(el);
        trackTrigger(el, false);
      } else if (record.attributeName === 'data-motion-paused') {
        const loop = ownBinding(el, 'loop');
        if (el.hasAttribute('data-motion-paused')) loop?.pause();
        else loop?.play();
      } else {
        // Only `hidden` moves a legacy presence: a trigger attribute, or the old mark a legacy presence writes in
        // `data-motion-presence`, does not.
        if (record.attributeName === 'hidden') syncPresence(el);
        trackTrigger(el, false);
      }
    }
  }

  /**
   * The attribute names the observer watches: the legacy ones, and the trigger ones. Once the attributes entry has landed, its exact names,
   * which include the options of the defined triggers; until then the starting names and the names of the defined triggers.
   */
  function watchedAttributes(): string[] {
    const exact =
      triggersState === 'ready'
        ? attributesModule()?.attributeNames(defined)
        : undefined;
    const triggers =
      exact ??
      [...STARTING_TRIGGERS, ...defined.keys()].map(
        (name) => `data-motion-${name}`,
      );
    return [...LEGACY_ATTRIBUTES, ...triggers];
  }

  /** Observes the attributes of `watchedAttributes`: a call replaces the set observed, so it is made again when the names change. */
  function watchAttributes(): void {
    watching = true;
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: watchedAttributes(),
    });
  }

  /** The selector of the elements a trigger attribute starts on: the built-in triggers, and the defined ones, and the app states. */
  function startSelector(): string {
    // An element with app states is found by `data-motion-state`, which no trigger name gives (spec §3.11).
    return [
      `[${STATE_ATTRIBUTE}]`,
      ...[...STARTING_TRIGGERS, ...defined.keys()].map(
        (name) => `[data-motion-${name}]`,
      ),
    ].join(', ');
  }

  /** The elements under `node`, the node itself included, that a trigger attribute starts on. */
  function startingUnder(node: Node): MotionElement[] {
    const selector = startSelector();
    const within =
      node instanceof Element || node instanceof Document
        ? [...node.querySelectorAll(selector)]
        : [];
    return [
      ...(node instanceof Element && node.matches(selector) ? [node] : []),
      ...within,
    ].filter(motionable);
  }

  /**
   * Whether an element carries a trigger attribute that starts it: a built-in name or a defined one with a value, a bare built-in
   * attribute such as `data-motion-layout`, or app states. An old presence mark is not a trigger.
   */
  function startsTrigger(el: Element): boolean {
    return (
      [...STARTING_TRIGGERS, ...defined.keys()].some(
        (name) => triggerValueOf(el, name) !== '',
      ) ||
      MARKUP_BARE_TRIGGERS.some((name) =>
        el.hasAttribute(`data-motion-${name}`),
      ) ||
      hasAppStates(el)
    );
  }

  /**
   * Whether the scanner reads an attribute: a legacy one, a trigger's own or one of its options, a target's or one of its options (so that
   * a change of it is read, spec §3.10), or an app state's.
   */
  function readsAttribute(name: string): boolean {
    if ((LEGACY_ATTRIBUTES as readonly string[]).includes(name)) return true;
    if (name.startsWith(STATE_PREFIX)) return true;
    return [
      ...STARTING_TRIGGERS,
      ...defined.keys(),
      ...Object.keys(MARKUP_TARGETS),
    ].some(
      (trigger) =>
        name === `data-motion-${trigger}` ||
        name.startsWith(`data-motion-${trigger}-`),
    );
  }

  /**
   * Observes an element whole while it carries `data-motion-state`: a `data-motion-state-<name>` it gains later is a name the exact names of
   * the observer cannot follow, since a prefix is no attribute filter. Each element is observed once; disconnecting the scanner ends it.
   */
  const wholeWatched = new WeakSet<Element>();
  function watchWhole(el: MotionElement): void {
    if (!el.hasAttribute(STATE_ATTRIBUTE) || wholeWatched.has(el)) return;
    wholeWatched.add(el);
    observer.observe(el, { attributes: true });
  }

  /** The defined trigger of a name, as the engine knows it: the reading looks up its options here. */
  const resolveDefined = (
    name: string,
  ): { readonly options?: readonly string[] } | undefined =>
    resolveTrigger(name);

  /** Reports a message in development, each message once: an undeclared option is said once, however often its element is read. */
  const reportTrigger = (message: string): void => {
    if (!development || reportedTriggers.has(message)) return;
    reportedTriggers.add(message);
    console.error(message);
  };

  /** Learns a defined trigger: its name and declared options join the observed attributes, and the elements that carry it are read. */
  function learnDefined(name: string): void {
    defined.set(name, resolveTrigger(name)?.options ?? []);
    if (watching) watchAttributes();
    for (const el of root.querySelectorAll(`[data-motion-${name}]`))
      if (motionable(el)) trackTrigger(el, false);
  }

  /** Whether the attributes entry is there: an element inserted now is then attached in the task of its insertion. */
  function modulesLoaded(): boolean {
    return attributesModule() !== undefined;
  }

  /** The elements the scanner holds a trigger on, or kinds it read from their markup. */
  function held(): MotionElement[] {
    return [
      ...new Set([...triggerOf.keys(), ...waitingTriggers.keys(), ...marked]),
    ];
  }

  /**
   * Forgets the triggers of the elements that left the root under the removed nodes. They are found from what the scanner holds, not from
   * the starting selector: an element whose trigger attribute went in the same batch as its removal no longer matches that selector.
   */
  function forgetTriggersUnder(removed: readonly Node[]): void {
    for (const el of held())
      if (!root.contains(el) && removed.some((node) => node.contains(el)))
        forgetTrigger(el);
  }

  /**
   * Records, at sight, the kinds that the starting attributes of an element take (spec §3.10): the scanner does it before it binds the
   * element's `data-motion` list, and at each change of an attribute it is handed. The options are not read here: the entry reads them.
   */
  function sight(el: MotionElement): void {
    const starting = startingKindsOf(el);
    if (Object.keys(starting).length > 0) marked.add(el);
    else marked.delete(el);
    markupKinds(el, starting, development);
  }

  /**
   * Hands an element to the trigger scanner: it is read, attached, updated or detached by what its attributes give. Until the attributes
   * entry is there it waits, and meeting a trigger attribute starts its load. A waiting element plays its entry only when the entry was
   * there at its insertion: an element painted before it is attached has none.
   */
  function trackTrigger(el: MotionElement, entering: boolean): void {
    if (!current(el)) return;
    watchWhole(el);
    sight(el);
    if (!triggerOf.has(el) && !waitingTriggers.has(el) && !startsTrigger(el))
      return;
    if (triggersState !== 'ready') {
      if (!waitingTriggers.has(el))
        waitingTriggers.set(el, entering && modulesLoaded());
      startTriggers();
      return;
    }
    syncTrigger(el, entering);
  }

  /**
   * Starts the load of the attributes entry, once: when it is there already, the scanner is ready in this task.
   * Otherwise the observer watches its exact names once it has landed, and only then are the waiting elements read.
   */
  function startTriggers(): void {
    if (triggersState !== 'idle') return;
    if (modulesLoaded()) {
      becomeReady();
      return;
    }
    triggersState = 'loading';
    loadAttributes().then(
      () => {
        if (live) becomeReady();
      },
      (error: unknown) => {
        triggersState = 'idle';
        if (development)
          console.error('[@udixio/motion] The triggers failed to load:', error);
      },
    );
  }

  /**
   * The scanner is ready: the observer watches the exact names, and each waiting element is read. One element that cannot be read or
   * attached does not hold back the others: it is reported in development.
   */
  function becomeReady(): void {
    triggersState = 'ready';
    watchAttributes();
    for (const [el, entering] of [...waitingTriggers]) {
      waitingTriggers.delete(el);
      if (!current(el)) continue;
      try {
        syncTrigger(el, entering);
      } catch (error) {
        if (development)
          console.error(
            '[@udixio/motion] A trigger could not be attached:',
            error,
          );
      }
    }
  }

  /** Reads the trigger attributes of an element: attaches it, updates its attachment, or detaches it when none is left. */
  function syncTrigger(el: MotionElement, entering: boolean): void {
    const description =
      attributesModule()?.readTriggerAttributes(el, resolveDefined, {
        report: reportTrigger,
        enterOnAttach: entering,
      }) ?? null;
    if (description === null) {
      forgetTrigger(el);
      return;
    }
    const owned = triggerOf.get(el);
    if (owned !== undefined) owned.update(description);
    else triggerOf.set(el, attach(el, description, { development }));
  }

  /**
   * Detaches the attachment of an element that left the root or lost its trigger attributes, and forgets the element and the kinds it
   * read from the markup.
   */
  function forgetTrigger(el: MotionElement): void {
    triggerOf.get(el)?.detach();
    triggerOf.delete(el);
    waitingTriggers.delete(el);
    if (marked.delete(el)) markupKinds(el, {}, development);
  }

  for (const el of scannedElements(root)) bind(el, false);
  const observer = new MutationObserver(observe);
  watchAttributes();
  // The defined triggers: those the engine has defined already, and those it defines later, as they are defined.
  stopDefined = onTriggerDefined(learnDefined);
  for (const name of definedTriggers()) learnDefined(name);
  for (const el of startingUnder(root)) trackTrigger(el, false);
  const unsubscribe = onMotionDefined((ref) => {
    const waiting = pending.get(ref.name);
    if (!waiting) return;
    pending.delete(ref.name);
    // Only the defined name is bound: the other names of the element keep their bindings, and it takes its listed place.
    for (const el of waiting) {
      if (!current(el) || !namesOf(el).includes(ref.name)) continue;
      bindRef(el, ref, false);
      orderMotions(el, listedOf(el));
      if (waitingStates.has(el)) replayState(el);
    }
  });
  const unsubscribeSequences = onSequenceDefined((ref) => {
    const waiting = pending.get(ref.name);
    if (!waiting) return;
    pending.delete(ref.name);
    // A sequence bound once its name is defined is settled: it does not play on the page it was waiting for.
    for (const el of waiting) if (waitingStates.has(el)) replayState(el);
    whenSequences((api) => {
      for (const el of waiting)
        if (current(el) && isHtmlElement(el) && namesOf(el).includes(ref.name))
          bindSequence(api, el, ref.name, false);
    });
  });
  const unsubscribeValues = onValueDefined((ref) => {
    const waiting = pendingValues.get(ref.name);
    if (!waiting) return;
    pendingValues.delete(ref.name);
    whenValues((api) => {
      for (const el of waiting)
        if (
          current(el) &&
          isHtmlElement(el) &&
          valueNamesOf(el).includes(ref.name)
        )
          bindValue(api, el, ref.name);
    });
  });
  const unsubscribeGestures = onGestureDefined((ref) => {
    const waiting = pendingGestures.get(ref.name);
    if (!waiting) return;
    pendingGestures.delete(ref.name);
    whenGestures((api) => {
      for (const el of waiting)
        if (current(el) && isHtmlElement(el) && gestureNameOf(el) === ref.name)
          bindGestureName(api, el, ref.name);
    });
  });

  const scanner = {
    root,
    suspend(scope: Element) {
      suspended.add(scope);
    },
    disconnect() {
      scanners.delete(scanner);
      live = false;
      observer.disconnect();
      unsubscribe();
      unsubscribeSequences();
      unsubscribeValues();
      unsubscribeGestures();
      for (const el of new Set([
        ...bound.keys(),
        ...boundSequences.keys(),
        ...boundValues.keys(),
        ...boundGestures.keys(),
      ]))
        forget(el);
      pending.clear();
      waitingStates.clear();
      pendingValues.clear();
      pendingGestures.clear();
      stopDefined?.();
      for (const el of held()) forgetTrigger(el);
    },
  };
  scanners.add(scanner);
  return scanner.disconnect;
}
