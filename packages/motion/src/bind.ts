import type { MotionHandle } from './contract.js';
import type { LegacySpec, MotionKind } from './define-motion.js';
import { bindings } from './kind-bindings.js';

export { nameOf } from './slots.js';

export interface MotionBinding {
  /** The handle of the motion that plays or played last (pause, reverse, seek), or null before the first one. */
  readonly handle: MotionHandle | null;
  /** Whether the element is present: false once an exit has started. */
  readonly present: boolean;
  /** The verb of the bound definition; null for a kind a component reserves (`owner`). */
  readonly verb: LegacySpec['verb'] | null;
  /** The kind of the binding: `presence`, `emphasis`, `layout`, `view` (a reveal or a scrub) or `loop`. */
  readonly kind: MotionKind;
  /**
   * The component that reserves this kind of the element for its own animations (`reserveMotion`), such as `Snackbar`;
   * undefined for a motion. A reserved kind is a slot: its calls do nothing, and only the component's release frees it.
   */
  readonly owner?: string;
  /** Whether a loop is paused at the author's request; undefined for the other kinds. */
  readonly paused?: boolean;
  /**
   * Replay an emphasis, replay a reveal from its first frame, compare a layout and move it now, or resume a loop: the handle
   * of what plays. A scrub follows the scroll, so it plays nothing; a presence is shown or hidden with `setPresent`: both
   * return undefined, and development reports the call once per element.
   */
  play(): MotionHandle | undefined;
  /** Pause a loop, at the author's request (WCAG 2.2.2); `play()` resumes it. Refused for every other kind. */
  pause(): void;
  /**
   * Run the exit (`false`) or the entry (`true`) of a presence motion. Resolves to `'finished'` or `'cancelled'` and never
   * rejects: on a failure the element is left in its destination state.
   */
  setPresent(present: boolean): Promise<'finished' | 'cancelled'>;
  /**
   * Cancel the motion and release the inline state it wrote. The binding is then inert: `setPresent` resolves `'finished'` at
   * once, `play` returns a finished handle (undefined for a presence or a scrub, as before) and `pause` does nothing, without
   * touching the element (a call that does not apply to its kind still throws).
   */
  destroy(): void;
}

/**
 * The bindings of an element, at most one per kind, as the kind map of the element holds them.
 * @param target - The element.
 * @returns The bindings the element holds.
 */
export function getMotions(target: Element): MotionBinding[] {
  return [...(bindings.get(target)?.values() ?? [])];
}
