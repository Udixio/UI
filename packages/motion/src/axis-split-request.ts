// The request for the axis-split entry (spec §4.1, §4.3; §12, ruling 23): asked for at the moments when a split may become possible on an
// element, which the notes of `claims/split-port.ts` and the definitions of `define-motion.ts` read. The entry is never waited for here.
import type { MotionRef } from './define-motion.js';
import { axisSplitModule, loadAxisSplit } from './axis-split-loader.js';
import { reportLoadFailure } from './load-report.js';

/**
 * Whether the entry can still come: a page has a document to load it into, and the entry is not there yet. The condition of a load
 * that `requestAxisSplit` asks for, and so of a registry that waits for the load: a server render has neither.
 * @returns Whether a load of the entry is to be asked for and waited for.
 */
export function awaitsAxisSplit(): boolean {
  return typeof document !== 'undefined' && axisSplitModule() === undefined;
}

/**
 * Asks for the axis-split entry, once: nothing where `awaitsAxisSplit` is false. A failed load is reported in development, once per
 * page (ruling 10); the calls that waited for the entry are dropped by `loadAxisSplit`.
 */
export function requestAxisSplit(): void {
  if (!awaitsAxisSplit()) return;
  loadAxisSplit().catch((error: unknown) => {
    if (__MOTION_CHECKS__) reportLoadFailure('axis-split', error);
  });
}

/** The keys of a `timingBy` that name an axis of a split property. */
const AXIS_KEYS: ReadonlySet<string> = /* @__PURE__ */ new Set([
  'x',
  'y',
  'scaleX',
  'scaleY',
]);

/**
 * The listener of the definitions: a motion defined with its axes timed apart asks for the entry at its definition (spec §4.1, ruling 23).
 * The main entry registers it, since `define-motion.ts` is read by the manifest generator, which admits no dynamic import.
 * @param ref - The definition, as `defineMotion` made it.
 */
export function requestForDefinition(ref: MotionRef): void {
  if ('timingBy' in ref.spec && timesAxesApart(ref.spec.timingBy))
    requestAxisSplit();
}

/**
 * Whether a `timingBy` times the two axes of a property apart: one of its keys names `x`, `y`, `scaleX` or `scaleY`. Pure.
 * @param timingBy - The timing of some keys of a motion, as written.
 * @returns Whether a key names an axis.
 */
export function timesAxesApart(timingBy: object | undefined): boolean {
  if (timingBy === undefined) return false;
  return Object.keys(timingBy).some((key) => AXIS_KEYS.has(key));
}
