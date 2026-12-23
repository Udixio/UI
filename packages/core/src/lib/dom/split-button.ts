import {
  animateStyle,
  type MotionHandle,
  type SpringRef,
} from '@udixio/motion/animate';
import type { SplitButtonSize } from '../interfaces/split-button.interface';
import { isRtl } from './direction.js';

export type SplitButtonDismissReason = 'escape' | 'outside';

export interface SplitButtonControllerOptions {
  root: HTMLElement;
  primaryButton: HTMLElement;
  menuButton: HTMLElement;
  menuIcon: HTMLElement;
  size?: SplitButtonSize;
  onDismiss: (reason: SplitButtonDismissReason) => void;
  reducedMotion?: () => boolean;
}

export interface SplitButtonController {
  setOpen(open: boolean, instant?: boolean): void;
  restoreFocusOnClose(): void;
  destroy(): void;
}

/**
 * The inner corners and the chevron change on the default effects spring: Material 3 (Compose) forbids a bounce on the
 * shape of a button, and a chevron turned past 180 degrees would overshoot. Both settle without overshoot.
 */
const SHAPE_TIMING: SpringRef = 'spring.default.effects';
const RESTING_INNER_RADIUS: Record<SplitButtonSize, number> = {
  xSmall: 4,
  small: 4,
  medium: 4,
  large: 8,
  xLarge: 12,
};

type CornerRadiusProperty =
  | 'borderTopLeftRadius'
  | 'borderTopRightRadius'
  | 'borderBottomLeftRadius'
  | 'borderBottomRightRadius';

interface InnerCornerProperties {
  top: CornerRadiusProperty;
  bottom: CornerRadiusProperty;
  topCss: string;
}

interface ButtonShapeState {
  button: HTMLElement;
  corners: InnerCornerProperties;
  hovered: boolean;
  focused: boolean;
  pressed: boolean;
  target: number;
  motion?: MotionHandle;
}

function isHovered(button: HTMLElement): boolean {
  try {
    return button.matches(':hover');
  } catch {
    return false;
  }
}

function isFocusVisible(button: HTMLElement, root: HTMLElement): boolean {
  try {
    return button.matches(':focus-visible');
  } catch {
    return root.ownerDocument.activeElement === button;
  }
}

function isDisabled(button: HTMLElement): boolean {
  return button.matches(':disabled, [aria-disabled="true"]');
}

/**
 * The radius a corner shows, read from its computed style: a held or animated radius is not in the inline style.
 */
function getComputedRadius(
  element: HTMLElement,
  property: string,
  fallback: number,
): number {
  const value = Number.parseFloat(
    element.ownerDocument.defaultView
      ?.getComputedStyle(element)
      .getPropertyValue(property) ?? '',
  );
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Shares independent per-button corner morphs, chevron motion, outside
 * dismissal, Escape and Tab handling, and focus restoration across framework adapters.
 * The corners and the chevron move on `@udixio/motion`; the document reduced
 * motion policy applies, and `reducedMotion` is an extra override.
 */
export function createSplitButtonController({
  root,
  primaryButton,
  menuButton,
  menuIcon,
  size = 'small',
  onDismiss,
  reducedMotion = () => false,
}: SplitButtonControllerOptions): SplitButtonController {
  const ownerDocument = root.ownerDocument;
  const restingInnerRadius = RESTING_INNER_RADIUS[size];
  const getInnerCornerProperties = () => {
    return isRtl(root)
      ? {
          primary: {
            top: 'borderTopLeftRadius',
            bottom: 'borderBottomLeftRadius',
            topCss: 'border-top-left-radius',
          } satisfies InnerCornerProperties,
          menu: {
            top: 'borderTopRightRadius',
            bottom: 'borderBottomRightRadius',
            topCss: 'border-top-right-radius',
          } satisfies InnerCornerProperties,
        }
      : {
          primary: {
            top: 'borderTopRightRadius',
            bottom: 'borderBottomRightRadius',
            topCss: 'border-top-right-radius',
          } satisfies InnerCornerProperties,
          menu: {
            top: 'borderTopLeftRadius',
            bottom: 'borderBottomLeftRadius',
            topCss: 'border-top-left-radius',
          } satisfies InnerCornerProperties,
        };
  };

  const cornerProperties = getInnerCornerProperties();
  const createShapeState = (
    button: HTMLElement,
    corners: InnerCornerProperties,
  ): ButtonShapeState => ({
    button,
    corners,
    hovered: isHovered(button),
    focused: isFocusVisible(button, root),
    pressed: false,
    target: Number.NaN,
  });

  const primaryShape = createShapeState(
    primaryButton,
    cornerProperties.primary,
  );
  const menuShape = createShapeState(menuButton, cornerProperties.menu);
  const shapes = [primaryShape, menuShape];
  const pointerPresses = new Map<number, ButtonShapeState>();

  let isOpen = root.dataset['open'] === 'true';
  let restoreFocus = false;
  let destroyed = false;
  let iconMotion: MotionHandle | undefined;
  let listening = false;
  let pointerEndListening = false;

  const getExpandedRadius = (button: HTMLElement) => {
    const height = button.getBoundingClientRect().height;
    return height > 0 ? height / 2 : 20;
  };

  const applyRadius = (shape: ButtonShapeState, radius: number) => {
    animateStyle(shape.button, radiusFrame(shape, radius), { atOnce: true });
  };

  const releaseCorners = (shape: ButtonShapeState) => {
    animateStyle(
      shape.button,
      { [shape.corners.top]: null, [shape.corners.bottom]: null },
      { atOnce: true },
    );
  };

  /**
   * The inner radius the corners show now. A running morph and a held
   * radius are both read where they show.
   */
  const getShownRadius = (shape: ButtonShapeState) =>
    getComputedRadius(shape.button, shape.corners.topCss, restingInnerRadius);

  const stopShape = (shape: ButtonShapeState) => {
    shape.motion?.cancel();
    shape.motion = undefined;
  };

  const radiusFrame = (shape: ButtonShapeState, radius: number) => ({
    [shape.corners.top]: `${radius}px`,
    [shape.corners.bottom]: `${radius}px`,
  });

  const syncShape = (shape: ButtonShapeState, instant = false) => {
    if (destroyed) return;
    const selected = shape === menuShape && isOpen;
    const shouldExpand =
      !isDisabled(shape.button) &&
      (selected || shape.hovered || shape.focused || shape.pressed);
    const nextRadius = shouldExpand
      ? getExpandedRadius(shape.button)
      : restingInnerRadius;
    if (nextRadius === shape.target) return;

    // Read before the running morph is stopped: the new one starts from it.
    const previousRadius = getShownRadius(shape);
    stopShape(shape);
    shape.target = nextRadius;

    if (
      instant ||
      reducedMotion() ||
      Math.abs(previousRadius - nextRadius) < 0.01
    ) {
      applyRadius(shape, nextRadius);
      return;
    }

    const morph = animateStyle(
      shape.button,
      [radiusFrame(shape, previousRadius), radiusFrame(shape, nextRadius)],
      { timing: SHAPE_TIMING },
    );
    shape.motion = morph;
    void morph.finished.then(() => {
      if (shape.motion === morph) shape.motion = undefined;
    });
  };

  const getShapeForTarget = (
    target: EventTarget | null,
  ): ButtonShapeState | undefined => {
    if (!target || typeof (target as Node).nodeType !== 'number') {
      return undefined;
    }
    const node = target as Node;
    return shapes.find(
      (shape) => !isDisabled(shape.button) && shape.button.contains(node),
    );
  };

  const handlePrimaryPointerEnter = () => {
    primaryShape.hovered = true;
    syncShape(primaryShape);
  };
  const handlePrimaryPointerLeave = () => {
    primaryShape.hovered = false;
    syncShape(primaryShape);
  };
  const handleMenuPointerEnter = () => {
    menuShape.hovered = true;
    syncShape(menuShape);
  };
  const handleMenuPointerLeave = () => {
    menuShape.hovered = false;
    syncShape(menuShape);
  };

  const handleFocusIn = (shape: ButtonShapeState) => () => {
    shape.focused = isFocusVisible(shape.button, root);
    syncShape(shape);
  };
  const handleFocusOut = (shape: ButtonShapeState) => () => {
    queueMicrotask(() => {
      if (destroyed) return;
      shape.focused = isFocusVisible(shape.button, root);
      syncShape(shape);
    });
  };
  const handlePrimaryFocusIn = handleFocusIn(primaryShape);
  const handlePrimaryFocusOut = handleFocusOut(primaryShape);
  const handleMenuFocusIn = handleFocusIn(menuShape);
  const handleMenuFocusOut = handleFocusOut(menuShape);

  const removePointerEndListeners = () => {
    if (!pointerEndListening) return;
    ownerDocument.removeEventListener('pointerup', handlePointerEnd, true);
    ownerDocument.removeEventListener('pointercancel', handlePointerEnd, true);
    pointerEndListening = false;
  };

  const handlePointerEnd = (event: Event) => {
    const pointerId = (event as PointerEvent).pointerId ?? 1;
    const shape = pointerPresses.get(pointerId);
    if (!shape) return;
    pointerPresses.delete(pointerId);
    shape.pressed = [...pointerPresses.values()].includes(shape);
    syncShape(shape);
    if (pointerPresses.size === 0) removePointerEndListeners();
  };

  const handleInteractionPointerDown = (event: Event) => {
    const shape = getShapeForTarget(event.target);
    if (!shape) return;
    const pointerId = (event as PointerEvent).pointerId ?? 1;
    const previousShape = pointerPresses.get(pointerId);
    if (previousShape) {
      pointerPresses.delete(pointerId);
      previousShape.pressed = [...pointerPresses.values()].includes(
        previousShape,
      );
      syncShape(previousShape);
    }
    pointerPresses.set(pointerId, shape);
    shape.pressed = true;
    syncShape(shape);
    if (!pointerEndListening) {
      ownerDocument.addEventListener('pointerup', handlePointerEnd, true);
      ownerDocument.addEventListener(
        'pointercancel',
        handlePointerEnd,
        true,
      );
      pointerEndListening = true;
    }
  };

  const handleOutsidePointerDown = (event: Event) => {
    if (!root.contains(event.target as Node)) {
      restoreFocus = false;
      onDismiss('outside');
    }
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const target = event.target as Node;
    if (!root.contains(target)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      restoreFocus = true;
      onDismiss('escape');
      return;
    }
    const menu = root.querySelector<HTMLElement>('[role="menu"]');
    if (event.key !== 'Tab' || !menu?.contains(target)) return;
    // The browser then moves the focus from the button, and must not find the menu on its way.
    restoreFocus = false;
    menuButton.focus();
    menu.inert = true;
    onDismiss('outside');
  };

  const startListening = () => {
    if (listening) return;
    ownerDocument.addEventListener(
      'pointerdown',
      handleOutsidePointerDown,
      true,
    );
    ownerDocument.addEventListener('keydown', handleKeyDown, true);
    listening = true;
  };

  const stopListening = () => {
    if (!listening) return;
    ownerDocument.removeEventListener(
      'pointerdown',
      handleOutsidePointerDown,
      true,
    );
    ownerDocument.removeEventListener('keydown', handleKeyDown, true);
    listening = false;
  };

  for (const shape of shapes) syncShape(shape, true);
  animateStyle(
    menuIcon,
    { rotate: isOpen ? '180deg' : '0deg' },
    { atOnce: true },
  );

  primaryButton.addEventListener('pointerenter', handlePrimaryPointerEnter);
  primaryButton.addEventListener('pointerleave', handlePrimaryPointerLeave);
  menuButton.addEventListener('pointerenter', handleMenuPointerEnter);
  menuButton.addEventListener('pointerleave', handleMenuPointerLeave);
  primaryButton.addEventListener('focusin', handlePrimaryFocusIn);
  primaryButton.addEventListener('focusout', handlePrimaryFocusOut);
  menuButton.addEventListener('focusin', handleMenuFocusIn);
  menuButton.addEventListener('focusout', handleMenuFocusOut);
  root.addEventListener('pointerdown', handleInteractionPointerDown, true);
  if (isOpen) startListening();

  return {
    setOpen(open, instant = false) {
      if (destroyed || open === isOpen) return;
      isOpen = open;
      // Selection expands only the menu button; interaction shapes stay local
      // to the button that receives hover, focus-visible, or press input.
      syncShape(menuShape, instant);

      if (open) {
        restoreFocus = false;
        startListening();
      } else {
        stopListening();
        if (restoreFocus) {
          restoreFocus = false;
          queueMicrotask(() => {
            if (!destroyed && !isOpen) menuButton.focus();
          });
        }
      }

      if (instant || reducedMotion()) {
        iconMotion?.cancel();
        iconMotion = undefined;
        animateStyle(
          menuIcon,
          { rotate: open ? '180deg' : '0deg' },
          { atOnce: true },
        );
        return;
      }

      // A turn that is running is carried from the angle the chevron shows.
      const interrupted = iconMotion !== undefined;
      const turn = animateStyle(
        menuIcon,
        { rotate: open ? '180deg' : '0deg' },
        { timing: SHAPE_TIMING, carry: interrupted },
      );
      iconMotion = turn;
      void turn.finished.then(() => {
        if (iconMotion === turn) iconMotion = undefined;
      });
    },
    restoreFocusOnClose() {
      restoreFocus = true;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopListening();
      removePointerEndListeners();
      pointerPresses.clear();
      primaryButton.removeEventListener(
        'pointerenter',
        handlePrimaryPointerEnter,
      );
      primaryButton.removeEventListener(
        'pointerleave',
        handlePrimaryPointerLeave,
      );
      menuButton.removeEventListener('pointerenter', handleMenuPointerEnter);
      menuButton.removeEventListener('pointerleave', handleMenuPointerLeave);
      primaryButton.removeEventListener('focusin', handlePrimaryFocusIn);
      primaryButton.removeEventListener('focusout', handlePrimaryFocusOut);
      menuButton.removeEventListener('focusin', handleMenuFocusIn);
      menuButton.removeEventListener('focusout', handleMenuFocusOut);
      root.removeEventListener(
        'pointerdown',
        handleInteractionPointerDown,
        true,
      );
      for (const shape of shapes) stopShape(shape);
      iconMotion?.cancel();
      iconMotion = undefined;
      // A kept frame is an animation this controller made: the corners and the chevron are given back whether or not a
      // motion runs.
      for (const shape of shapes) releaseCorners(shape);
      animateStyle(menuIcon, { rotate: null }, { atOnce: true });
    },
  };
}
