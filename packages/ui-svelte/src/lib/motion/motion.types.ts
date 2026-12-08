import type {
  GestureOptions,
  Live,
  MotionEndEvent,
  MotionStartEvent,
} from '@udixio/motion';

/**
 * What changes on an element of the `motion` attachment, read through its getter: each key is under the name of the trigger it belongs to,
 * and `present` and `state` are at the top, as the core's `Live` gives them.
 */
export interface MotionLive extends Live {
  /**
   * The value the `change` trigger watches: each change of it plays the motion, and the first value plays none. A live option: a new
   * value attaches nothing again.
   *
   * @example
   * ```svelte
   * <p {@attach motion({ change: 'shake' }, () => ({ change: { watch: errors } }))}>…</p>
   * ```
   */
  change?: { watch?: unknown };
  /**
   * The value the `layout` trigger watches: a change of it flies the element to its new box. A live option.
   *
   * @example
   * ```svelte
   * <div {@attach motion({ layout: true }, () => ({ layout: { watch: wide } }))}>…</div>
   * ```
   */
  layout?: { watch?: unknown };
  /**
   * Holds a loop while true and plays it again when false. A live option.
   *
   * @example
   * ```svelte
   * <span {@attach motion({ loop: { motion: 'spin', paused: false } }, () => ({ loop: { paused } }))}></span>
   * ```
   */
  loop?: { paused?: boolean };
  /**
   * Called when a transition of the element begins, with the `motion-start` event that the core dispatches on it.
   *
   * @example
   * ```svelte
   * <button {@attach motion({ press: 'dip' }, () => ({ onStart: (event) => track(event) }))}>…</button>
   * ```
   */
  onStart?: (event: MotionStartEvent) => void;
  /**
   * Called when a transition of the element ends, with the `motion-end` event that the core dispatches on it.
   *
   * @example
   * ```svelte
   * <p {@attach motion({ change: 'shake' }, () => ({ change: { watch: errors }, onEnd: done }))}>…</p>
   * ```
   */
  onEnd?: (event: MotionEndEvent) => void;
}

/**
 * Options of the `motionValue` attachment. They are read through a getter, when a number arrives.
 */
export interface MotionValueAttachmentOptions {
  /**
   * Called with each new number of the value, after it is written. It is not called with the number the value starts from.
   *
   * @example
   * ```svelte
   * <div {@attach motionValue('tilt', () => ({ onChange: (n) => (angle = n) }))}>…</div>
   * ```
   */
  onChange?: (next: number) => void;
}

/**
 * Options of the `motionGesture` attachment. They are read through a getter, when an event arrives.
 */
export interface MotionGestureAttachmentOptions {
  /**
   * Called when a drag is released and has come to rest, with the offset it came to rest at in `detail`.
   */
  onDragEnd?: (event: CustomEvent<{ x: number; y: number }>) => void;
  /**
   * Called with each swipe. Calling `event.preventDefault()` keeps the element in place; removing it from a list needs none.
   */
  onSwipe?: (event: CustomEvent<{ direction: 'start' | 'end' }>) => void;
  /**
   * Called with each reorder step, before the element moves. Calling `event.preventDefault()` keeps the order as it is.
   */
  onReorder?: (event: CustomEvent<{ from: number; to: number }>) => void;
  /**
   * Where focus goes when a swipe flies out with focus inside the element (WCAG 2.4.3): an element, or a function that gives
   * one then; `false` leaves focus where it is. Without one, focus moves to the next sibling with the same gesture, else the
   * previous one, else the parent. Read when the swipe flies out.
   */
  restoreFocus?: GestureOptions['restoreFocus'];
}

/**
 * Options of the `motionSequence` attachment. They are read through a getter, when the sequence binds.
 */
export interface MotionSequenceAttachmentOptions {
  /**
   * Treat the content as already in place: no entry. Default: false, except that a new source on a bound element is settled.
   */
  settled?: boolean;
}
