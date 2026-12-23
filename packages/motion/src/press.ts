import type { MotionElement } from './contract.js';

/** Calls back when an element is pressed by a primary pointer or by the keyboard, and when that press ends. */
export type PressStart = (
  event: PointerEvent | KeyboardEvent,
) => (() => void) | void;

/** The options of `press`: whether the keyboard starts a press. */
export interface PressOptions {
  /** Whether Enter and Space start a press on a focused element, as a primary pointer does; true by default. */
  readonly keyboard?: boolean;
}

/**
 * Starts a press on an element: a primary pointer down on it, or, unless `keyboard` is false, Enter or Space pressed while it has
 * focus. `onStart` receives the starting event and may return a callback that runs when the press ends (the pointer is released or
 * cancelled, or the key is released or the element loses focus). A press does not start while one is active on the element. Returns
 * the function that detaches the element: a press in progress is then dropped without its callback.
 * @param element - The element that is pressed.
 * @param onStart - Called at the start of each press.
 * @param options - Whether the keyboard starts a press.
 * @returns The function that detaches the element.
 */
export function press(
  element: MotionElement,
  onStart: PressStart,
  options: PressOptions = {},
): () => void {
  const keyboard = options.keyboard ?? true;
  // An SVG element has the same pointer and key events: the listeners are typed as an HTML element's, whose overloads name them.
  const target = element as HTMLElement;
  const view = element.ownerDocument.defaultView ?? window;
  let end: (() => void) | undefined;
  let active = false;
  let detachPress: (() => void) | undefined;

  /** Ends the press in progress and runs its callback once. */
  const finish = (): void => {
    if (!active) return;
    active = false;
    detachPress?.();
    detachPress = undefined;
    const callback = end;
    end = undefined;
    callback?.();
  };

  /** Starts a press for `event`, then listens for the event that ends it. */
  const begin = (
    event: PointerEvent | KeyboardEvent,
    listen: () => () => void,
  ): void => {
    const callback = onStart(event);
    active = true;
    end = typeof callback === 'function' ? callback : undefined;
    detachPress = listen();
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (active || event.button !== 0 || !event.isPrimary) return;
    const pointerId = event.pointerId;
    begin(event, () => {
      const onPointerEnd = (end: PointerEvent): void => {
        if (end.pointerId === pointerId) finish();
      };
      view.addEventListener('pointerup', onPointerEnd);
      view.addEventListener('pointercancel', onPointerEnd);
      return () => {
        view.removeEventListener('pointerup', onPointerEnd);
        view.removeEventListener('pointercancel', onPointerEnd);
      };
    });
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (active || event.target !== element || event.repeat) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const key = event.key;
    begin(event, () => {
      const onKeyUp = (release: KeyboardEvent): void => {
        if (release.key === key) finish();
      };
      target.addEventListener('keyup', onKeyUp);
      target.addEventListener('blur', finish);
      return () => {
        target.removeEventListener('keyup', onKeyUp);
        target.removeEventListener('blur', finish);
      };
    });
  };

  target.addEventListener('pointerdown', onPointerDown);
  if (keyboard) target.addEventListener('keydown', onKeyDown);

  return () => {
    target.removeEventListener('pointerdown', onPointerDown);
    target.removeEventListener('keydown', onKeyDown);
    active = false;
    end = undefined;
    detachPress?.();
    detachPress = undefined;
  };
}
