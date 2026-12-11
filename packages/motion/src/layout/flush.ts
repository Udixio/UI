import {
  flipFrames,
  sameBox,
  toLayoutBox,
  toVisualBox,
  type Box,
  type OwnTransform,
} from '../flip.js';
import { motionDisabledIn, motionScaleIn } from '../motion-style.js';
import type { ContentPlan, Stretch } from '../project.js';
import { waapiProvider } from '../providers/waapi.js';
import type { MotionRuntime } from '../runtime.js';
import { anchorOf, holdAnchor, releaseAnchor } from '../anchor.js';
import {
  playbackOf,
  restFrames,
  startContent,
  startFlightEvents,
  stopFlight,
} from './flight.js';
import {
  centredOn,
  contentPlanOf,
  depthOf,
  flyingChange,
  isNegligible,
  resizes,
  scalesMoving,
  stretchesCorners,
} from './plan.js';
import {
  contentOf,
  hasText,
  holdInFlight,
  measure,
  measureWith,
  ownOf,
  radiiOf,
  referenceOf,
  unitOf,
  visualBoxOf,
} from './measure.js';
import { dispose, layoutScopeOf, relevant, scopeOf, scopes } from './scope.js';
import { SHARED_WINDOW, sharedOf } from '../shared-registry.js';
import {
  FIELDS,
  type Change,
  type Field,
  type Item,
  type PlannedMove,
  type ReferenceRects,
  type Scope,
  type Velocity,
} from './types.js';
import { presencePhaseOf } from '../presence-state.js';
import { settleClaims } from '../claims.js';
import { AXIS_CHANNELS } from '../axes.js';
import { reportsIn } from '../development.js';

/** A changed element whose content is planned in this flush: its content nodes go to `list`; `from` and `visual` are its visual boxes before and after. */
interface Host {
  from: Box;
  visual: Box;
  list: ContentPlan[];
  unit: Stretch;
  live: Map<HTMLElement, Box> | null;
}

export function scopeFor(root: HTMLElement): Scope {
  const existing = scopes.get(root);
  if (existing) return existing;
  const scope: Scope = {
    root,
    items: new Map(),
    observer: new MutationObserver((records) => {
      const changes = records.filter(relevant);
      if (changes.length > 0) flush(scope, changes);
    }),
    resize: new ResizeObserver(() => refresh(scope, true)),
    onScroll: () => refresh(scope, false),
  };
  scope.observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true,
  });
  scope.resize.observe(root);
  root.addEventListener('scroll', scope.onScroll, {
    capture: true,
    passive: true,
  });
  scopes.set(root, scope);
  return scope;
}

/** An element that left the scope follows its new scope, without animating this time. */
function adopt(element: HTMLElement, item: Item): void {
  stopFlight(item);
  const scope = scopeFor(layoutScopeOf(element));
  scope.items.set(element, item);
  scopeOf.set(element, scope);
  measure(scope, element, item);
}

/** The followed elements that a mutation may have changed the content of: the nearest followed element containing each changed node. */
function dirtyItemsOf(
  scope: Scope,
  records: readonly MutationRecord[],
): Set<Item> {
  const dirty = new Set<Item>();
  for (const record of records) {
    let node: Element | null =
      record.target instanceof Element
        ? record.target
        : record.target.parentElement;
    for (; node; node = node.parentElement) {
      const item =
        node instanceof HTMLElement ? scope.items.get(node) : undefined;
      if (item) {
        dirty.add(item);
        break;
      }
      if (node === scope.root) break;
    }
  }
  return dirty;
}

/** Whether an element is entering or leaving: its presence phase is `enter` or `exit`, and its presence owns its transform. */
function isPresenceBusy(element: HTMLElement): boolean {
  const phase = presencePhaseOf(element);
  return phase === 'enter' || phase === 'exit';
}

/**
 * Whether a gesture holds an element while it is dragged or reordered: its gesture moves it with its own spring, so the
 * layout keeps no box for it until the gesture lets go.
 */
function isHeld(element: HTMLElement): boolean {
  return element.hasAttribute('data-motion-dragging');
}

/**
 * Whether the layout follows the move of an element: it is connected, it is neither entering nor leaving (its presence owns its transform),
 * and no gesture holds it. These are the guards of the flush. `isFlying` and `retarget` apply them too, so that a change of an element the
 * flush does not follow does nothing to the layout.
 */
export function isFollowed(element: HTMLElement): boolean {
  return element.isConnected && !isPresenceBusy(element) && !isHeld(element);
}

/** Whether a box has no size: an element that is hidden, or not displayed. */
function isEmpty(box: Box): boolean {
  return box.w === 0 || box.h === 0;
}

/**
 * Whether a keyed element is in flight and no longer displayed: the change that hid it has not stopped its move, so the
 * move still says where it is on screen. A layout read, so the cheap checks come first.
 */
function isHiddenInFlight(
  element: HTMLElement,
  item: Item,
): item is Item & { shared: string } {
  return (
    item.shared !== undefined &&
    item.handle !== null &&
    element.getClientRects().length === 0
  );
}

/**
 * Remember the holder of a shared identity where its move puts it now, when it is in flight and no longer displayed, before
 * `arrival` recalls the identity: the arrival starts from there, as it does from a holder destroyed in flight. The holder may
 * be hidden in the change that shows the arrival, or removed before its binding is destroyed (a Svelte teardown lets its
 * binding go in a microtask, after the arrival has bound), and it may be followed in another scope.
 */
function holdHolderInFlight(
  holder: Element | undefined,
  key: string,
  arrival: HTMLElement,
): void {
  if (!(holder instanceof HTMLElement) || holder === arrival) return;
  const scope = scopeOf.get(holder);
  const item = scope?.items.get(holder);
  if (!scope || !item || item.shared !== key || !isHiddenInFlight(holder, item))
    return;
  holdInFlight(scope, holder, key, item);
}

/**
 * The box a shared identity was last seen at, in the frame of the reference of `element`, when `element` is visible and
 * the identity was held by another element that went away at most `SHARED_WINDOW` ms ago (reads only).
 */
function arrivalOf(
  scope: Scope,
  element: HTMLElement,
  key: string,
  runtime: MotionRuntime,
  rects: ReferenceRects,
): Box | undefined {
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return undefined;
  const registry = sharedOf(runtime);
  holdHolderInFlight(registry.holderOf(key), key, element);
  const page = registry.recall(key, element, SHARED_WINDOW);
  if (!page) return undefined;
  const reference = referenceOf(scope, element);
  let origin = rects.get(reference);
  if (!origin) {
    origin = reference.getBoundingClientRect();
    rects.set(reference, origin);
  }
  const win = element.ownerDocument.defaultView;
  return {
    cx: page.left - (win?.scrollX ?? 0) + page.width / 2 - origin.left,
    cy: page.top - (win?.scrollY ?? 0) + page.height / 2 - origin.top,
    w: page.width,
    h: page.height,
  };
}

/**
 * Compare the layout with the cache, and play the difference of every element that moved.
 * Reads come first in each pass, and a pass never reads after its own writes: the browser then recalculates
 * the style at most once per flush, not once per element. `records` are the mutations that caused the flush.
 */
export function flush(
  scope: Scope,
  records: readonly MutationRecord[] = [],
): void {
  for (const [element, item] of [...scope.items]) {
    if (element.isConnected && !scope.root.contains(element)) {
      scope.items.delete(element);
      adopt(element, item);
    }
  }
  if (scope.items.size === 0) {
    dispose(scope);
    return;
  }
  // 0. A keyed element in flight that is no longer displayed (hidden in the change that shows the one taking its place) is
  // remembered where its move puts it now, before its own flush below stops its move: an arrival, in this scope or in
  // another one flushed later, starts from there, as it does from a keyed element destroyed in flight.
  for (const [element, item] of scope.items) {
    if (element.isConnected && isHiddenInFlight(element, item))
      holdInFlight(scope, element, item.shared, item);
  }
  // 1. Reads only, nothing is stopped: find the elements whose place really changed. An element at rest
  // needs its rect alone, since its visual box already includes its own transform. Only an element in
  // flight needs its style, to undo the animated transform. An element at rest whose content may have
  // changed gets its content measured again.
  const rects: ReferenceRects = new Map();
  const dirty = dirtyItemsOf(scope, records);
  const changed: Change[] = [];
  // The elements in flight that are planned again: their new flight starts at the time of the timeline now (spec §3.9).
  const replanned = new Set<HTMLElement>();
  // The elements that enter or leave: their moves stop after this pass, which reads only.
  const busy: Item[] = [];
  // The elements that arrive in the place of a shared identity: each moves from the box its identity was last seen at.
  let morphs: Set<HTMLElement> | undefined;
  // An element whose parent is the root has the root as its reference: with none nested, the passes below that order or join followed elements do nothing.
  let nested = false;
  for (const [element, item] of scope.items) {
    if (!element.isConnected) continue;
    if (isPresenceBusy(element) || isHeld(element)) {
      // No box is kept for it: it is measured again at the first flush where it is present or released, without a move.
      busy.push(item);
      item.layout = undefined;
      item.visual = undefined;
      if (item.content.length > 0) item.content = [];
      continue;
    }
    // A keyed element at rest, with no visible box yet, may arrive in the place of its shared identity.
    if (
      item.shared !== undefined &&
      item.handle === null &&
      (!item.visual || isEmpty(item.visual))
    ) {
      const from = arrivalOf(scope, element, item.shared, item.runtime, rects);
      if (from) {
        nested = true;
        (morphs ??= new Set()).add(element);
        changed.push([element, item, from, null, null]);
        continue;
      }
    }
    if (!item.layout || !item.visual) {
      nested = true;
      if (item.handle === null) measure(scope, element, item, rects);
      continue;
    }
    // A child animated as content moves with its projector: it is changed with it, in 1b.
    if (item.projector !== null) {
      nested = true;
      continue;
    }
    const reference = referenceOf(scope, element);
    if (reference !== scope.root) nested = true;
    const visualNow = visualBoxOf(scope, element, rects, reference);
    if (item.handle !== null) {
      // In flight: the underlying layout box, with the animated transform undone.
      const own = ownOf(element);
      if (sameBox(toLayoutBox(visualNow, own), item.layout)) continue; // its destination did not change: keep flying
      // A carried move keeps the velocity its spring has now, and starts its content from where it is now, both read before anything is cancelled.
      changed.push(flyingChange(element, item, item.layout, item.visual, own));
      replanned.add(element);
    } else if (sameBox(visualNow, item.visual)) {
      // It did not move, but its content may have changed.
      if (dirty.has(item)) item.content = contentOf(scope, element);
    } else {
      // The visual box includes the element's own transform, which a state changes without moving the element: the layout box says
      // whether the element moved. A move starts from where the element is on the screen, its layout box with its own transform now.
      const own = ownOf(element);
      if (sameBox(toLayoutBox(visualNow, own), item.layout)) {
        item.rest = own;
        item.visual = visualNow;
        if (dirty.has(item)) item.content = contentOf(scope, element);
      } else {
        changed.push([
          element,
          item,
          toVisualBox(item.layout, own),
          null,
          null,
        ]);
      }
    }
  }
  // The moves of the elements that enter or leave stop here, before the writes below, whatever changed.
  for (const item of busy) stopFlight(item);
  // Nothing changed: no other move is stopped, planned or played.
  if (changed.length === 0) return;
  replan(scope, changed, nested, morphs, replanned);
}

/**
 * The velocity a planned move starts with (spec §9.2, point 5): the velocity of the flight the element was in, plus the velocity its settled
 * transitions had. A settled velocity is per second of real time, so it is multiplied by the scale of the element to be per second of the
 * spring's time, as the flight's velocity is. Null when the total is negligible, as `isNegligible` decides.
 * @param own - The velocity of the flight the element was in, or null.
 * @param settled - The velocity of each field the settled transitions had, per second of real time.
 * @param scale - The motion scale of the element.
 * @returns The velocity the move starts with, or null.
 */
function carriedVelocity(
  own: Velocity | null,
  settled: Partial<Record<Field, number>> | undefined,
  scale: number,
): Velocity | null {
  const total = {} as Velocity;
  for (const field of FIELDS)
    total[field] = (own?.[field] ?? 0) + (settled?.[field] ?? 0) * scale;
  return isNegligible(total) ? null : total;
}

/**
 * Plans and plays the changed elements of a flush, or of one retarget (spec §3.9): a changed element's children change with it, the
 * moves that change stop, its rest is measured, and its new move starts from where it was on the screen.
 * @param scope - The scope of the elements.
 * @param changed - The changed elements, each with the visual box it moves from.
 * @param nested - Whether a followed element is inside another one.
 * @param morphs - The elements that arrive in the place of their shared identity.
 * @param replanned - The elements in flight that are planned again: their new flight starts at the time of the timeline now.
 */
function replan(
  scope: Scope,
  changed: Change[],
  nested: boolean,
  morphs: Set<HTMLElement> | undefined,
  replanned: Set<HTMLElement>,
): void {
  // 1b. A followed child of a changed element is changed too, moved or not: its reference may now carry it as content.
  // Its box is planned in pass 3, from the content its reference is running when that carries it; a child in flight
  // by itself starts as an element in flight does.
  if (nested) {
    const changing = new Set(changed.map(([element]) => element));
    for (let grew = true; grew;) {
      grew = false;
      for (const [element, item] of scope.items) {
        if (
          changing.has(element) ||
          !element.isConnected ||
          !item.layout ||
          !item.visual ||
          !changing.has(referenceOf(scope, element))
        )
          continue;
        if (item.handle !== null && item.projector === null) {
          changed.push(
            flyingChange(
              element,
              item,
              item.layout,
              item.visual,
              ownOf(element),
            ),
          );
          replanned.add(element);
        } else
          changed.push([
            element,
            item,
            toVisualBox(item.layout, ownOf(element)),
            null,
            null,
          ]);
        changing.add(element);
        grew = true;
      }
    }
  }
  // 2. Writes: stop only the moves whose destination changed, and the content that they carry. The states of these elements finish their
  // transitions on the axes first: the rest measured below is where the states are going (spec §3.9).
  for (const [, item] of changed) stopFlight(item);
  // What each element's settled transitions had: the flight planned for the element starts with it (spec §9.2, point 5).
  const settled = new Map<HTMLElement, Partial<Record<Field, number>>>();
  for (const [element] of changed) {
    const velocities = settleClaims(element, AXIS_CHANNELS);
    if (velocities !== undefined)
      settled.set(element, { ...settled.get(element), ...velocities });
  }
  // 3. Reads, after the writes above: measure the new rest state of the changed elements, one computed style
  // per element, from which the move's rest transform, disabled flag and scale are all taken. The content is
  // planned against the cache as it was before this measure. A reference is planned before the elements it
  // contains: a changed element whose reference has a content plan joins that content, and has no move of its own.
  const rectsAfterWrites: ReferenceRects = new Map();
  // Without a nested element, no changed element references another, and the order of the change is kept.
  const references = new Set(
    nested ? changed.map(([element]) => referenceOf(scope, element)) : [],
  );
  const ordered = nested
    ? [...changed].sort((a, b) => depthOf(scope, a[0]) - depthOf(scope, b[0]))
    : changed;
  const hosts = new Map<HTMLElement, Host>();
  const nodes = new Map<HTMLElement, Item>(); // the followed elements that join a content plan, by element
  const planned: PlannedMove[] = [];
  for (const [element, item, from, velocity, live] of ordered) {
    const contentBefore = item.content;
    const style = getComputedStyle(element);
    const disabled = motionDisabledIn(style);
    const scale = motionScaleIn(style);
    const visual = measureWith(scope, element, item, style, rectsAfterWrites);
    // A morph plays its own move: it neither joins the content of its reference nor carries any content of its own.
    const morph = morphs !== undefined && morphs.has(element);
    const host =
      !morph && hosts.size > 0
        ? hosts.get(referenceOf(scope, element))
        : undefined;
    if (host) {
      // A node of the content of its reference: its own content hangs from it, and it is moved with the reference's content.
      const kind = hasText(element) ? 'text' : 'box';
      const node: ContentPlan = {
        element,
        kind,
        // Where it is on screen, when its reference's running content carries it; else its place at rest, in the reference's frame.
        before: host.live?.get(element) ?? centredOn(from, host.from),
        after: centredOn(visual, host.visual),
        rest: item.rest,
        radii: kind === 'box' ? radiiOf(style) : null,
        unit: host.unit,
        children:
          kind === 'box'
            ? contentPlanOf(contentBefore, item.content, element, host.live)
            : [],
      };
      host.list.push(node);
      nodes.set(element, item);
      if (kind === 'box')
        hosts.set(element, {
          from,
          visual,
          list: node.children,
          unit: unitOf(element, element.getBoundingClientRect()),
          live: host.live,
        });
      continue;
    }
    // A move with a visible velocity still flies when its frames are null: the element is then at its destination.
    const carry = carriedVelocity(velocity, settled.get(element), scale);
    const frames =
      flipFrames(from, visual, item.rest) ?? (carry && restFrames(item.rest));
    if (!frames) continue;
    // Its content follows a move that resizes it, or a scale that the velocity still carries, even at the same size.
    // A reference with followed children has a content plan even without content of its own: the children are its content.
    const follows = resizes(frames) || scalesMoving(carry);
    const content =
      !morph && follows && (item.content.length > 0 || references.has(element))
        ? contentPlanOf(contentBefore, item.content, element, live)
        : null;
    if (content)
      hosts.set(element, {
        from,
        visual,
        list: content,
        unit: unitOf(element, element.getBoundingClientRect()),
        live,
      });
    // A move that changes the size of its element by more than 3 % keeps its px corner radii round.
    const radii = stretchesCorners(frames) ? radiiOf(style) : null;
    planned.push({
      element,
      item,
      frames,
      velocity: carry,
      disabled,
      scale,
      content,
      radii,
      morph,
    });
  }
  if (planned.length === 0) return;
  // The scroller that anchors the scope is read before the writes: its anchoring is held while each flight runs.
  const scroller = anchorOf(scope.root);
  // 4. Writes only: no style is read from here on. The scheme and the policy are read once, before the writes.
  const scheme =
    scope.root.ownerDocument.documentElement.dataset.motionScheme === 'standard'
      ? 'standard'
      : 'expressive';
  if (planned[0].item.runtime.policy.reduced) return;
  for (const move of planned) {
    const { element, item, disabled, scale } = move;
    if (disabled || scale === 0) continue;
    try {
      const playback = playbackOf(move, scheme);
      if (
        !playback ||
        !Number.isFinite(playback.duration) ||
        playback.duration <= 0
      )
        continue;
      const handle = waapiProvider.animate({
        target: element,
        keyframes: playback.keyframes,
        timing: { duration: playback.duration, easing: playback.easing },
        commit: false,
        styles: playback.styles ?? undefined,
        startTime: replanned.has(element)
          ? (element.ownerDocument.timeline.currentTime ?? undefined)
          : undefined,
      });
      holdAnchor(scroller);
      item.handle = handle;
      item.flight = playback.flight;
      // A keyed element keeps the frames and the easing of its move: they tell where it is once it is detached.
      if (item.shared !== undefined)
        item.path = {
          frames: playback.keyframes,
          easing: playback.easing,
          reference: referenceOf(scope, element),
        };
      void handle.finished.then((outcome) => {
        releaseAnchor(scroller);
        if (item.handle === handle) stopFlight(item, outcome);
      });
      startContent(item, move, playback, nodes);
      startFlightEvents(item, element);
    } catch (error) {
      if (reportsIn(item.development))
        console.error('[@udixio/motion] layout move could not animate:', error);
    }
  }
}

/**
 * Plans again the flight of a followed element that is in flight, from where it is now and with the velocity it has, towards the rest
 * it measures now (spec §3.9). The layout entry's `retarget` calls it once a state has changed the element's rest: `change` runs once
 * the flight is stopped, and before the rest is measured.
 * @param scope - The scope of the element.
 * @param element - The element in flight.
 * @param item - Its record, whose layout and visual boxes are set.
 * @param own - Where its flight is now, as an own transform.
 * @param change - What changes the rest of the element.
 */
export function replanFlight(
  scope: Scope,
  element: HTMLElement,
  item: Item,
  own: OwnTransform,
  change?: () => void,
): void {
  if (!isFollowed(element) || !item.layout || !item.visual) return change?.();
  // Where it is, and the velocity it has, are read before the flight stops.
  const moving = flyingChange(element, item, item.layout, item.visual, own);
  stopFlight(item);
  change?.();
  replan(scope, [moving], true, undefined, new Set([element]));
}

/**
 * The layout changed without a mutation (resize, scroll): update the cache now, animate nothing.
 * Synchronous on purpose: a ResizeObserver callback runs right after layout and a scroll event once per
 * frame, so a change made just after either is flushed against a fresh cache. The content is measured on a
 * resize only: a scroll moves the element, not the content relative to it.
 */
function refresh(scope: Scope, content: boolean): void {
  const rects: ReferenceRects = new Map();
  for (const [element, item] of scope.items) {
    // An element animated as content is measured with its projector, whose move it follows. An element entering or leaving, or held by a gesture, is
    // measured once present or released.
    if (
      !element.isConnected ||
      item.projector !== null ||
      isPresenceBusy(element) ||
      isHeld(element)
    )
      continue;
    if (item.handle === null) {
      measure(scope, element, item, rects, content);
    } else {
      item.layout = toLayoutBox(
        visualBoxOf(scope, element, rects),
        ownOf(element),
      );
      item.visual = toVisualBox(item.layout, item.rest);
    }
  }
}
