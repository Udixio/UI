'use client';

import { MOTION_BOX } from '@udixio/motion';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { iClose } from '@udixio/icons-rounded-400/close';
import {
  type SideSheetInterface,
  sideSheetStyle,
  resolveSideSheetCloseLabel,
} from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import {
  createSideSheetController,
  createSideSheetTransitionController,
  type SideSheetTransitionController,
} from '@udixio/core/dom';
import { useLocale } from '../locale';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';
import { Divider } from './Divider';
import { IconButton } from './IconButton';

export type { SideSheetPosition, SideSheetVariant } from '@udixio/core';

export type ReactSideSheetProps = ReactProps<SideSheetInterface> & {
  children?: ReactNode;
  /** Notifies an accepted open-state request. */
  onOpenChange?: (open: boolean) => void;
  /** Portal target for `variant="modal"`. Defaults to `document.body`. */
  container?: Element | null;
};

export const useSideSheetStyle = createUseStyle(sideSheetStyle);

/**
 * Side sheets show secondary content anchored to the side of the screen.
 * @status beta
 * @category Layout
 * @devx
 * - `open` is controlled; `defaultOpen` initializes uncontrolled usage. Defaults to `true`.
 * - `variant="modal"` renders into a portal on `document.body` by default; pass `container` to
 *   portal elsewhere (for example to confine a demo to a bounded box). It renders nothing on the
 *   server and during the first client render, then portals once mounted.
 * - `divider` is ignored for `variant="modal"`, which never renders one.
 * - The open/close width and backdrop transitions are implemented once on `@udixio/motion` in
 *   `@udixio/core/dom`, so React and Angular share the same timing, reduced-motion behavior, and
 *   cleanup. `motion` picks the timing of the width; the backdrop keeps its effects spring.
 * @a11y
 * - `variant="modal"` renders `role="dialog"` and `aria-modal`, traps focus by making every other
 *   child of `document.body` (or `container`) inert while open, moves initial focus into the panel,
 *   closes on Escape, restores focus to the previously focused element on close, and locks body
 *   scroll.
 * - Whichever variant, the panel is `inert` and `aria-hidden` while closed, and reduced-motion
 *   preference keeps state changes immediate and fully perceivable.
 * - `variant="standard"` is persistent layout chrome: a `region` named by `title`, with no
 *   focus trap or Escape handling.
 * - `title`, when provided, labels the panel through `aria-labelledby`.
 * @limitations
 * - `children` stay mounted while closed, since the panel is always present for its open/close
 *   animation; expensive subtrees are not torn down until the `SideSheet` itself unmounts.
 * - The open/close animation transitions `width`, not a transform, so it can be less smooth for a
 *   very large panel or on a low-powered device.
 * - A `min-w-*` class on the panel applies as soon as the sheet opens, so the opening width does not
 *   animate from zero. Width classes (`w-*`, `sm:w-*`, `max-w-*`) need no care: the closed state overrides them.
 */
export const SideSheet = ({
  variant = 'standard',
  className,
  children,
  title,
  position = 'end',
  open: openProp,
  defaultOpen = true,
  divider,
  onOpenChange,
  closeIcon = iClose,
  closeLabel,
  motion,
  container,
  ...rest
}: ReactSideSheetProps) => {
  const { messages } = useLocale();
  const isModal = variant === 'modal';

  const [isOpen, setOpen] = useControllableState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
    componentName: 'SideSheet',
    stateName: 'open',
  });

  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const panelRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const rawTitleId = useId();
  const titleId = `side-sheet-title-${rawTitleId.replace(/:/g, '')}`;

  const styles = useSideSheetStyle({
    variant,
    title,
    position,
    open: openProp,
    defaultOpen,
    closeIcon,
    closeLabel,
    divider,
    motion,
    isOpen,
    className,
  });

  const transitionControllerRef = useRef<SideSheetTransitionController | null>(
    null,
  );
  const skipNextOpenEffectRef = useRef(true);
  // The timing is keyed by value: an inline `motion` object is new on each render, and must not rebuild the controller.
  const timingKey = JSON.stringify(motion?.timing ?? null);

  useEffect(() => {
    if (isModal && !isMounted) return;
    if (!panelRef.current) return;
    const controller = createSideSheetTransitionController({
      container: panelRef.current,
      overlay: overlayRef.current,
      timing: motion?.timing,
    });
    transitionControllerRef.current = controller;
    controller.setOpen(isOpen, true);
    return () => {
      controller.destroy();
      if (transitionControllerRef.current === controller) {
        transitionControllerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModal, isMounted, timingKey]);

  useEffect(() => {
    if (skipNextOpenEffectRef.current) {
      skipNextOpenEffectRef.current = false;
      return;
    }
    transitionControllerRef.current?.setOpen(isOpen);
  }, [isOpen]);

  useEffect(() => {
    if (!isModal || !isOpen || !panelRef.current) return;
    const controller = createSideSheetController({
      panel: panelRef.current,
      overlay: overlayRef.current,
      container: container ?? document.body,
      onDismiss: () => setOpen(false),
    });
    return () => controller.destroy();
  }, [isModal, isOpen, isMounted, container, setOpen]);

  const showDivider = isModal ? false : (divider ?? true);

  const render = () => (
    <>
      {isModal && (
        <div
          ref={overlayRef}
          onClick={() => setOpen(false)}
          aria-hidden="true"
          inert={!isOpen}
          className={styles.overlay}
        />
      )}
      <div
        {...rest}
        ref={panelRef}
        className={styles.sideSheet}
        role={isModal ? 'dialog' : title ? 'region' : undefined}
        aria-modal={isModal ? true : undefined}
        aria-labelledby={title ? titleId : undefined}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className={styles.container}>
          <div className={styles.header}>
            {title && (
              <p id={titleId} className={styles.title}>
                {title}
              </p>
            )}
            <IconButton
              size={'small'}
              label={resolveSideSheetCloseLabel(
                { closeLabel, title },
                messages,
              )}
              icon={closeIcon}
              onClick={() => setOpen(false)}
              className={styles.closeButton}
            ></IconButton>
          </div>
          <div className={styles.content}>{children}</div>
        </div>
        {showDivider && (
          <Divider className={styles.divider} orientation="vertical" />
        )}
      </div>
    </>
  );

  if (isModal) {
    return isMounted
      ? createPortal(render(), container ?? document.body)
      : null;
  }

  return render();
};

/**
 * A modal sheet is in a portal: it has no box to give, so `<Motion as={SideSheet} variant="modal">` binds nothing. A standard
 * sheet's panel is its box (it holds its own presence and layout; another kind binds there).
 */
const boxOfSideSheet = (props: Record<string, unknown>): 'none' | undefined =>
  props['variant'] === 'modal' ? 'none' : undefined;
SideSheet[MOTION_BOX] = boxOfSideSheet;
