import type { MotionHandle, VisualFrame } from './contract.js';

const noop = (): void => undefined;

/** A handle that is already finished: no duration, no effect. */
export function settledHandle(): MotionHandle {
  return {
    backend: 'waapi',
    delay: 0,
    duration: 0,
    currentTime: 0,
    finished: Promise.resolve('finished'),
    velocity: { value: 0, source: 'unavailable' },
    play: noop,
    pause: noop,
    reverse: noop,
    seek: noop,
    cancel: noop,
  };
}

/**
 * One handle that drives all the given handles together, on their common timeline: `delay` is the earliest child
 * delay, `duration` runs from there to the latest end of the children, and `seek` takes the delay-inclusive time of
 * the children, as `currentTime` does. Each child is clamped to its own end, delay included, so that a handle's end
 * is `delay + duration`, for a leaf and for a composition alike.
 */
export function composeHandles(handles: MotionHandle[]): MotionHandle {
  if (handles.length === 0) return settledHandle();
  const delay = Math.min(...handles.map(handle => handle.delay));
  const end = Math.max(...handles.map(handle => handle.delay + handle.duration));
  return {
    backend: handles[0].backend,
    delay,
    duration: end - delay,
    get currentTime() {
      return Math.max(...handles.map(handle => handle.currentTime));
    },
    finished: Promise.all(handles.map(handle => handle.finished)).then(
      results => (results.includes('cancelled') ? 'cancelled' : 'finished'),
    ),
    velocity: { value: 0, source: 'unavailable' },
    play: () => handles.forEach(handle => handle.play()),
    pause: () => handles.forEach(handle => handle.pause()),
    reverse: () => handles.forEach(handle => handle.reverse()),
    seek: timeMs =>
      handles.forEach(handle => handle.seek(Math.min(timeMs, handle.delay + handle.duration))),
    cancel: () => handles.forEach(handle => handle.cancel()),
  };
}

/**
 * A handle that exists before its animation: commands wait for the real handle, except cancel.
 * `cancelled` tells whether the handle was cancelled before its real handle arrived, and `onCancel` is called at that moment.
 * @param onCancel - Called when the handle is cancelled before its real handle arrives.
 * @returns The handle, whether it was cancelled, and the function that gives it its real handle.
 */
export function deferredHandle(onCancel?: () => void): { handle: MotionHandle; readonly cancelled: boolean; resolve(real: MotionHandle): void } {
  let real: MotionHandle | undefined;
  let cancelled = false;
  let settle!: (result: 'finished' | 'cancelled') => void;
  const finished = new Promise<'finished' | 'cancelled'>(done => {
    settle = done;
  });
  const handle: MotionHandle = {
    backend: 'waapi',
    get delay() {
      return real?.delay ?? 0;
    },
    get duration() {
      return real?.duration ?? 0;
    },
    get currentTime() {
      return real?.currentTime ?? 0;
    },
    finished,
    get velocity() {
      return real?.velocity ?? { value: 0, source: 'unavailable' };
    },
    play: () => real?.play(),
    pause: () => real?.pause(),
    reverse: () => real?.reverse(),
    seek: timeMs => real?.seek(timeMs),
    cancel() {
      if (real) real.cancel();
      else if (!cancelled) {
        cancelled = true;
        onCancel?.();
        settle('cancelled');
      }
    },
  };
  return {
    handle,
    get cancelled() {
      return cancelled;
    },
    resolve(next) {
      if (cancelled) {
        next.cancel();
        return;
      }
      real = next;
      void next.finished.then(settle);
    },
  };
}

function keepFields(
  keyframes: VisualFrame[],
  keep: (field: string) => boolean,
): VisualFrame[] {
  const frames = keyframes.map(
    frame =>
      Object.fromEntries(
        Object.entries(frame).filter(([field]) => keep(field)),
      ) as VisualFrame,
  );
  return frames.some(frame => Object.keys(frame).length > 0) ? frames : [];
}

/**
 * Split keyframes into effects (opacity, and the stroke drawn: both follow the critically damped spring, which never
 * overshoots past 1 and so never opens a gap at the end of a stroke) and the remaining spatial fields.
 * Frames keep their index so both lists share the same offsets.
 */
export function splitFrames(keyframes: VisualFrame[]): {
  effects: VisualFrame[];
  spatial: VisualFrame[];
} {
  return {
    effects: keepFields(keyframes, field => field === 'opacity' || field === 'draw'),
    spatial: keepFields(keyframes, field => field !== 'opacity' && field !== 'draw'),
  };
}
