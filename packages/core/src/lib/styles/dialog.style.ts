import type { DialogInterface } from '../interfaces';
import { type ClassNameComponent, cx, defaultClassNames } from '../utils';

const dialogConfig: ClassNameComponent<DialogInterface> = ({
  variant,
  icon,
  hasActions,
}) => {
  const isFullScreen = variant === 'full-screen';

  return {
    // The layer that holds the scrim and centers the surface. A dialog opened from another one comes later in the DOM, so
    // its layer covers the first dialog, scrim included.
    viewport: cx(
      'fixed inset-0 z-50 flex items-center justify-center',
      !isFullScreen && 'p-6',
    ),
    overlay: 'absolute inset-0 bg-[black]/[0.32]',
    dialog: cx(
      'flex flex-col overflow-hidden outline-none',
      isFullScreen
        ? 'size-full bg-surface'
        : 'min-w-70 max-w-140 max-h-full rounded-[28px] bg-surface-container-high',
    ),
    header: cx(
      'flex shrink-0',
      isFullScreen
        ? 'h-14 items-center gap-2 pe-2 ps-4'
        : [
            'flex-col gap-4 px-6 pt-6',
            icon && 'items-center text-center',
            // A headline alone, over an empty content.
            !hasActions && 'has-[+:empty]:pb-6',
          ],
    ),
    icon: 'size-6 text-secondary',
    title: cx(
      'text-on-surface',
      isFullScreen
        ? 'min-w-0 flex-1 truncate text-title-large'
        : 'text-headline-small',
    ),
    closeButton: 'shrink-0 text-on-surface',
    // The content scrolls on its own, so the headline and the actions stay in view.
    content: cx(
      'min-h-0 flex-1 overflow-y-auto empty:hidden px-6 text-body-medium text-on-surface-variant',
      isFullScreen ? 'py-6' : ['pt-4', !hasActions && 'pb-6'],
    ),
    supportingText: 'not-last:mb-4',
    actions: cx(
      'flex shrink-0 items-center gap-2',
      isFullScreen ? 'ms-auto' : 'flex-wrap justify-end p-6',
    ),
  };
};

export const dialogStyle = defaultClassNames<DialogInterface>(
  'dialog',
  dialogConfig,
);
