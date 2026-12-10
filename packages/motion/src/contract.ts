import type {
  ManifestLength,
  ManifestLengthField,
  ManifestShorthand,
} from './manifest-contract.js';
/** The fields a provider's frame writes as numbers: opacity, and the shorthands of the engine. */
type NumericField = ManifestShorthand | 'opacity';
/** The visual values of a frame that are numbers: what a layout computes, in px, degrees, or a fraction. */
export type NumericVisualFrame = Partial<Record<NumericField, number>>;
/** The visual values of a frame: a number for each field, and for x and y a length too, a number (px) or a string such as '-50%'. */
export type VisualFrame = Partial<
  Record<Exclude<NumericField, ManifestLengthField>, number>
> &
  Partial<Record<ManifestLengthField, number | ManifestLength>>;
/** An element a motion moves: an HTML element, or an SVG element (a shape can draw its stroke, a path can morph). */
export type MotionElement = HTMLElement | SVGElement;
/** `iterations` defaults to 1; `Infinity` repeats forever. Only the WAAPI provider takes another count than 1. */
export type MotionTiming = {
  duration: number;
  easing: string;
  delay?: number;
  iterations?: number;
};
export type MotionRequest = {
  target: MotionElement;
  keyframes: VisualFrame[];
  timing: MotionTiming;
  /** Default true. `false` removes the animation at its end and writes nothing inline. */
  commit?: boolean;
  /**
   * Extra CSS declarations per keyframe, camelCase, one entry per keyframe: corrections of the layout engine, which only
   * the WAAPI provider supports. They are for corrections that end at rest: a commit does not persist them.
   */
  styles?: ReadonlyArray<Readonly<Record<string, string>>>;
  /**
   * The time on the document timeline at which the animation starts, instead of the next frame. Only the WAAPI provider takes it: the
   * layout gives the time of a flight it plans again, which then starts where its position was read.
   */
  startTime?: CSSNumberish;
};
export type MotionBackend = 'waapi' | 'animejs';
export type Capability =
  | 'compositor'
  | 'spring-velocity'
  | 'scroll-timeline'
  | 'layout-flip'
  | 'discrete'
  | 'text-split'
  | 'svg-morph'
  | 'gesture';

/**
 * The handle of a loop: `pause()` holds it where it is, and `play()` runs it again. The `paused` option stays the source of truth: its
 * next change applies after a call of the handle. Out of view, in a hidden tab or under reduced motion the loop rests whatever it says.
 *
 * Read it from `getBinding(element, 'loop')?.handle`. The binding is `undefined` until the engine has bound the loop, and the handle is
 * `null` for a loop with no motion: until then, hold the loop with `paused`. A handle kept across a rebind (a change of the motion) is
 * stale: it does nothing, so read the binding again.
 */
export interface LoopHandle {
  /** Holds the loop where it is, until `play()` or a change of `paused`. */
  pause(): void;
  /** Runs the loop again, unless the view, the tab or the reduced motion holds it. */
  play(): void;
}

/** A motion that plays: it can be paused, reversed, sought and cancelled, and it says when it ends. */
export interface MotionHandle {
  /** The provider that plays it: `waapi` (the Web Animations API), `animejs` or `css`. */
  readonly backend: MotionBackend;
  /** Milliseconds before the motion starts; 0 when it has none. `duration` does not include it. */
  readonly delay: number;
  /** Milliseconds one iteration of the motion lasts, without its delay. `end` gives the whole play. */
  readonly duration: number;
  /** Milliseconds at which the motion ends, its delay and every iteration included; `Infinity` when it never ends. Absent: `delay + duration`. */
  readonly end?: number;
  /** Milliseconds elapsed in the animation, delay included; frozen once settled. */
  readonly currentTime: number;
  /** Resolves to `'finished'` when the motion ends, or `'cancelled'`; never rejects. */
  readonly finished: Promise<'finished' | 'cancelled'>;
  /** value is a placeholder when source is unavailable. */
  readonly velocity: {
    value: number;
    source: 'exact' | 'estimated' | 'unavailable';
    /** Per WAAPI property, the velocity of each of its components, in the unit of the component per second of real time (spec §9.2, point 1). */
    components?: Readonly<Record<string, readonly number[]>>;
  };
  /** Resume a paused motion. */
  play(): void;
  /** Hold the motion where it is. */
  pause(): void;
  /**
   * Play the motion backwards from where it is; called again, forwards. A reversed motion ends at its start, on its first keyframe. The
   * handle of a held state does nothing: a state goes back by its release.
   */
  reverse(): void;
  /** Move to `timeMs` milliseconds, delay included. */
  seek(timeMs: number): void;
  /** Stop the motion where it is; `finished` resolves to `'cancelled'`. */
  cancel(): void;
}

export interface MotionProvider {
  readonly backend: MotionBackend;
  readonly capabilities: ReadonlySet<Capability>;
  animate(request: MotionRequest): MotionHandle;
  activeCount(): number;
}

/**
 * Whether the handle of a binding is a motion's: a loop's handle (`LoopHandle`) pauses and plays the loop, and has no `finished` for an
 * attachment to wait for when the binding returns.
 * @param handle - The handle of a binding.
 * @returns True for a motion's handle.
 */
export function isMotionHandle(
  handle: MotionHandle | LoopHandle,
): handle is MotionHandle {
  return 'finished' in handle;
}
