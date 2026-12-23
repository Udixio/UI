'use client';

import { MOTION_BOX } from '@udixio/motion';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { iClose } from '@udixio/icons-rounded-400/close';
import {
  dialogStyle,
  resolveDialogCloseLabel,
  type DialogInterface,
} from '@udixio/core';
import {
  createDialogTransitionController,
  createModalController,
  type DialogTransitionController,
} from '@udixio/core/dom';
import type { ReactProps } from '../utils/react-props';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';
import { Icon } from '../icon';
import { useLocale } from '../locale';
import { IconButton } from './IconButton';

export type { DialogRole, DialogVariant } from '@udixio/core';

export type ReactDialogProps = Omit<
  ReactProps<DialogInterface>,
  'aria-labelledby' | 'aria-modal' | 'ref'
> & {
  /** Content of the dialog, under its supporting text. It scrolls when it is taller than the screen. */
  children?: ReactNode;
  /** Buttons of the dialog: at the bottom of a basic dialog, at the end of the header of a full-screen one. */
  actions?: ReactNode;
  /** Notifies an accepted open-state request. */
  onOpenChange?: (open: boolean) => void;
  /** Portal target. Defaults to `document.body`. */
  container?: Element | null;
};

export const useDialogStyle = createUseStyle(dialogStyle);

/**
 * Dialogs interrupt people with a decision, a message or a short task, above the rest of the page.
 * @status beta
 * @category Communication
 * @devx
 * - Use `open` with `onOpenChange` for controlled state, or `defaultOpen` for uncontrolled state.
 * - `actions` takes the buttons, as `<Button variant="text" size="small">`: the size Material 3 gives them. Each one closes the
 *   dialog itself, by setting `open` to `false`.
 * - It renders into a portal on `document.body`, or in `container`. Its content is mounted while it is open and until its
 *   exit has played: nothing is rendered on the server, nor while it is closed.
 * - `motion` picks the timing of the surface's travel; it is read as the dialog opens.
 * @a11y
 * - Exposes `role="dialog"` (or `alertdialog`) and `aria-modal`, named by `title` and described by `supportingText`.
 * - Every other child of the portal target is inert and the page does not scroll while it is open. The focus moves to the
 *   element with `autoFocus`, else to the first focusable one, and returns to the element that had it as the dialog closes.
 * - Escape and a press on the scrim close it, unless `dismissible` is `false`.
 * - It opens and closes at once under reduced motion.
 * @limitations
 * - `title` is plain text; put richer content in `children`.
 * - `icon` is ignored by the full-screen variant, and `closeIcon` and `closeLabel` by the basic one.
 */
export const Dialog = ({
  variant = 'basic',
  title,
  supportingText,
  icon,
  open: openProp,
  defaultOpen = false,
  dismissible = true,
  role = 'dialog',
  closeIcon = iClose,
  closeLabel,
  motion,
  actions,
  children,
  container,
  onOpenChange,
  className,
  'aria-describedby': describedBy,
  ...restProps
}: ReactDialogProps) => {
  const { messages } = useLocale();
  const isFullScreen = variant === 'full-screen';
  const [isOpen, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    componentName: 'Dialog',
    stateName: 'open',
  });

  // The portal needs a DOM: the first client render matches the server, which renders nothing.
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);
  // A closed dialog stays rendered, inert, while its exit plays.
  const [isPresent, setIsPresent] = useState(false);
  const isShown = isMounted && isOpen;
  if (isShown && !isPresent) setIsPresent(true);
  const isRendered = isMounted && (isOpen || isPresent);

  const dialogRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Read while the dialog renders, before React mounts it: content with `autoFocus` takes the focus as it mounts.
  const wasShownRef = useRef(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  if (isShown && !wasShownRef.current) {
    returnFocusRef.current = document.activeElement as HTMLElement | null;
  }
  useLayoutEffect(() => {
    wasShownRef.current = isShown;
  }, [isShown]);

  const transitionRef = useRef<DialogTransitionController | null>(null);
  // Read as the dialog opens: a new timing or variant does not play the entrance of an open dialog again.
  const motionRef = useRef({ variant, timing: motion?.timing });
  motionRef.current = { variant, timing: motion?.timing };

  useLayoutEffect(() => {
    if (!isRendered || !dialogRef.current || !overlayRef.current) return;
    const transition = createDialogTransitionController({
      surface: dialogRef.current,
      overlay: overlayRef.current,
      ...motionRef.current,
      onExited: () => setIsPresent(false),
    });
    transitionRef.current = transition;
    return () => {
      transition.destroy();
      transitionRef.current = null;
    };
  }, [isRendered]);

  const dismissRef = useRef<() => void>(() => undefined);
  dismissRef.current = () => {
    if (dismissible) setOpen(false);
  };
  // Not a layout effect: React gives the focus back to the element that had it before a commit, which would undo the return.
  useEffect(() => {
    if (!isShown || !dialogRef.current) return;
    const modal = createModalController({
      surface: dialogRef.current,
      overlay: overlayRef.current,
      container,
      returnFocus: returnFocusRef.current,
      onEscape: () => dismissRef.current(),
    });
    return () => modal.destroy();
  }, [isShown, container]);

  // After the modal behaviour: the focus has left a closing dialog before its exit starts.
  useEffect(() => {
    transitionRef.current?.setOpen(isOpen);
  }, [isOpen]);

  const id = useId();
  const titleId = `${id}-title`;
  const supportingTextId = `${id}-supporting-text`;
  const hasActions = !!actions;

  const styles = useDialogStyle({
    variant,
    title,
    supportingText,
    icon,
    open: openProp,
    defaultOpen,
    dismissible,
    role,
    closeIcon,
    closeLabel,
    motion,
    isOpen,
    hasActions,
    className,
  });

  if (!isRendered) return null;

  const actionsSlot = hasActions && (
    <div className={styles.actions}>{actions}</div>
  );

  return createPortal(
    <div className={styles.viewport} inert={!isOpen}>
      <div
        ref={overlayRef}
        aria-hidden="true"
        className={styles.overlay}
        onClick={() => dismissRef.current()}
      />
      <div
        {...restProps}
        ref={dialogRef}
        className={styles.dialog}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={
          [supportingText && supportingTextId, describedBy]
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        <div className={styles.header}>
          {isFullScreen && (
            <IconButton
              size="small"
              label={resolveDialogCloseLabel({ closeLabel, title }, messages)}
              icon={closeIcon}
              onClick={() => setOpen(false)}
              className={styles.closeButton}
            />
          )}
          {!isFullScreen && icon && (
            <Icon icon={icon} className={styles.icon} />
          )}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {isFullScreen && actionsSlot}
        </div>
        <div className={styles.content}>
          {supportingText && (
            <p id={supportingTextId} className={styles.supportingText}>
              {supportingText}
            </p>
          )}
          {children}
        </div>
        {!isFullScreen && actionsSlot}
      </div>
    </div>,
    container ?? document.body,
  );
};

/** A dialog is in a portal and plays its own motion: it has no box to give, so `<Motion as={Dialog}>` binds nothing. */
Dialog[MOTION_BOX] = 'none';
