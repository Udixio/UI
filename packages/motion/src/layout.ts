/**
 * The public entry `@udixio/motion/layout`: the layout engine. The main entry loads it on demand, the first time a
 * layout motion is bound, so a site without layout motions never downloads it.
 */
import type { MotionHandle } from './contract.js';
import type { MotionRuntime } from './runtime.js';
import { holdInFlight, measure, ownOf } from './layout/measure.js';
import { sharedOf } from './shared-registry.js';
import { flush, isFollowed, replanFlight, scopeFor } from './layout/flush.js';
import { flightOwnOf, stopFlight } from './layout/flight.js';
import { dispose, layoutScopeOf, scopeOf, scopes } from './layout/scope.js';
import type { ContentNode, Item, LayoutFlight } from './layout/types.js';
import type { Box, OwnTransform } from './flip.js';

export type { LayoutFlight } from './layout/types.js';

export { layoutScopeOf };
export {
  flipFrames,
  sameBox,
  toLayoutBox,
  toVisualBox,
  parseOwnTransform,
} from './flip.js';
export type { Box, OwnTransform } from './flip.js';
export { springOffset, springVelocity, springSettleTime } from './spring.js';
export type { SpringParams } from './spring.js';
export {
  isStretched,
  parseRadii,
  correctedRadius,
  lerpBox,
  projectBox,
  projectText,
  stretchOf,
  sampleContent,
  liveContentBoxes,
  easingOf,
} from './project.js';
export type { Stretch, AxisProgress, ContentPlan, Radii } from './project.js';

/** The box a followed element was measured at, at rest: what a tracking that follows it again starts from. */
export interface LayoutMeasure {
  /** The layout box, which the element's own transform does not move. */
  readonly layout: Box;
  /** The visual box at rest, the one its ancestors see. */
  readonly visual: Box;
  /** The rest transform of the element. */
  readonly rest: OwnTransform;
  /** The content of the element, measured at rest. */
  readonly content: readonly ContentNode[];
}

export interface LayoutTracking {
  /** The move in flight, if any. */
  readonly handle: MotionHandle | null;
  /** Compare now, as the scope's observer would. */
  flush(): void;
  /** The box the element was last measured at, or undefined while it has none (it is held, or it left the layout). */
  measured(): LayoutMeasure | undefined;
  destroy(): void;
}

/**
 * Start following `target`: it moves to its new place when its scope changes, in the flight its options give. A `shared` element holds its
 * identity while it is followed. A `measured` box, from the tracking this one replaces, is the box the element starts from: it is compared
 * with the layout now, rather than measured again, so that a move made since is flown.
 */
export function trackLayout(
  target: HTMLElement,
  flight: Readonly<LayoutFlight>,
  options: {
    runtime: MotionRuntime;
    development?: boolean;
    shared?: string;
    measured?: LayoutMeasure;
  },
): LayoutTracking {
  const item: Item = {
    spec: flight,
    runtime: options.runtime,
    development: options.development ?? false,
    shared: options.shared,
    layout: options.measured?.layout,
    visual: options.measured?.visual,
    rest: options.measured?.rest ?? { x: 0, y: 0, sx: 1, sy: 1 },
    handle: null,
    flight: null,
    flightEnd: null,
    content: options.measured?.content ?? [],
    contentPlan: [],
    contentHandles: [],
    projected: [],
    projector: null,
    path: null,
  };
  const scope = scopeFor(layoutScopeOf(target));
  scope.items.set(target, item);
  scopeOf.set(target, scope);
  // A shared element is flushed at once, so that it arrives in the place of its identity now; the others are measured as before, unless
  // they carry the box they were measured at.
  if (item.shared !== undefined) flush(scope);
  else if (options.measured === undefined) measure(scope, target, item);
  return {
    get handle() {
      return item.handle;
    },
    flush() {
      const current = scopeOf.get(target);
      if (current) flush(current);
    },
    measured() {
      if (item.layout === undefined || item.visual === undefined)
        return undefined;
      return {
        layout: item.layout,
        visual: item.visual,
        rest: item.rest,
        content: item.content,
      };
    },
    destroy() {
      const current = scopeOf.get(target);
      // A keyed element that leaves in flight is remembered where it is on the screen now, not where it rests: its arrival
      // starts from there. A framework may have removed the element already: then the place is computed. The flight stops after that.
      if (current && item.shared !== undefined)
        holdInFlight(current, target, item.shared, item);
      stopFlight(item);
      if (item.shared !== undefined)
        sharedOf(options.runtime).forget(item.shared, target);
      if (!current) return;
      scopeOf.delete(target);
      current.items.delete(target);
      if (current.items.size === 0) dispose(current);
    },
  };
}

/** Compare now the scope that follows the neighbours of `element`, as its observer would after a mutation it can see. */
export function flushLayoutAround(element: HTMLElement): void {
  const scope = scopes.get(layoutScopeOf(element));
  if (scope) flush(scope);
}

/** The shared identities of a runtime, created by the layout engine the first time a shared element binds. */
export { sharedOf } from './shared-registry.js';
export type { SharedRegistry } from './shared-registry.js';

/**
 * Whether an element has a layout binding: `trackLayout` follows it, so the layout corrects its `translate` and `scale`.
 * @param element - The element.
 * @returns Whether the layout follows it.
 */
export function hasLayout(element: HTMLElement): boolean {
  return scopeOf.has(element);
}

/**
 * Whether an element is in flight: its move is planned and running, and the layout keeps its place. An element the layout does not follow
 * (removed, entering, leaving or held by a gesture) is not in flight.
 */
export function isFlying(element: HTMLElement): boolean {
  const item = scopeOf.get(element)?.items.get(element);
  return item?.handle != null && isFollowed(element);
}

/**
 * Plans again the flight of an element in flight, from where it is now and with the velocity it has, towards the rest it measures now:
 * a state changed the rest of the element while it flies. `change` runs once the flight is stopped and before the rest is measured, so
 * that a state which changes the rest writes from what is under the flight. For an element that is not in flight, or that the layout
 * does not follow (see `isFlying`), `change` runs alone.
 * @param element - The element.
 * @param change - What changes the rest of the element.
 */
export function retarget(element: HTMLElement, change?: () => void): void {
  const scope = scopeOf.get(element);
  const item = scope?.items.get(element);
  if (!scope || !item || item.handle === null) return change?.();
  replanFlight(
    scope,
    element,
    item,
    flightOwnOf(item) ?? ownOf(element),
    change,
  );
}
