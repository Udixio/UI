'use client';

import { useEffect, useRef, useState } from 'react';
import { iClose } from '@udixio/icons-rounded-400/close';
import {
  type SnackbarInterface,
  snackbarStyle,
  resolveSnackbarCloseLabel,
} from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import {
  createSnackbarAutoDismissController,
  createSnackbarTransitionController,
  type SnackbarTransitionController,
} from '@udixio/core/dom';
import { useLocale } from '../locale';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';
import { IconButton } from './IconButton';

export type ReactSnackbarProps = ReactProps<SnackbarInterface> & {
  /** Notifies an accepted open-state request. */
  onOpenChange?: (open: boolean) => void;
};

export const useSnackbarStyle = createUseStyle(snackbarStyle);

/**
 * Snackbars show a brief, non-blocking status message about an app process.
 * @status beta
 * @category Communication
 * @devx
 * - `open` is controlled; `defaultOpen` initializes uncontrolled usage. Defaults to `true`.
 * - `duration` (ms) auto-dismisses the snackbar; omit it to require an explicit `onOpenChange`
 *   or a click on the built-in close button.
 * - Renders in normal document flow at the call site. Fixed/bottom positioning, stacking, and
 *   queueing multiple snackbars are the caller's responsibility.
 * - The open and close transition (fade and scale, not height) is implemented once on
 *   `@udixio/motion` in `@udixio/core/dom`, shared with Angular. It applies the initial `open`
 *   state immediately; only transitions after the first render animate.
 * @a11y
 * - Renders `role="status"` and `aria-live="polite"` so assistive technology announces the
 *   message without interrupting the user. The live region is around the snackbar: it stays exposed while the
 *   snackbar is closed and `inert`, so that it is there before the message it announces.
 * - The auto-dismissal waits while the pointer or the focus is on the snackbar, and starts again once they leave.
 * - A snackbar that closes with the focus gives it back to the element that had it before.
 * @limitations
 * - No built-in queue/stacking for multiple simultaneous snackbars.
 */
export const Snackbar = ({
  message,
  className,
  duration,
  closeIcon = iClose,
  closeLabel,
  open: openProp,
  defaultOpen = true,
  onOpenChange,
  motion,
  style,
  ...restProps
}: ReactSnackbarProps) => {
  const { messages } = useLocale();
  const [isOpen, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    componentName: 'Snackbar',
    stateName: 'open',
  });

  const styles = useSnackbarStyle({
    className,
    closeIcon,
    closeLabel,
    duration,
    open: openProp,
    defaultOpen,
    isOpen,
    message,
    motion,
  });

  // The resting height is captured once: it only shapes the server and first-paint markup. After that the controller
  // owns the height, so a React re-render never rewrites it under an animation.
  const [initialHeight] = useState<0 | undefined>(() =>
    isOpen ? undefined : 0,
  );

  const panelRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SnackbarTransitionController | null>(null);

  useEffect(() => {
    if (!panelRef.current) return;
    const controller = createSnackbarTransitionController({
      panel: panelRef.current,
      open: isOpen,
      timing: motion?.timing,
    });
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.setOpen(isOpen);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !duration) return;
    const controller = createSnackbarAutoDismissController({
      panel: panelRef.current,
      duration,
      onDismiss: () => setOpen(false),
    });
    return () => controller.destroy();
  }, [isOpen, duration, setOpen]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="contents"
      data-motion-box="child"
    >
      <div
        {...restProps}
        ref={panelRef}
        style={{ ...style, height: initialHeight }}
        className={styles.snackbar}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className={styles.container}>
          <p className={styles.supportingText}>{message}</p>
          <IconButton
            onClick={() => setOpen(false)}
            className={styles.icon}
            stateColor="inverse-on-surface"
            icon={closeIcon}
            label={resolveSnackbarCloseLabel({ closeLabel }, messages)}
          />
        </div>
      </div>
    </div>
  );
};
