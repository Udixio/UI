import type { DialogProps } from '../interfaces';

/**
 * The accessible name of the close button of a full-screen dialog: `closeLabel` when given, otherwise `Close <title>`. The
 * default is English; a page in another language passes `closeLabel`.
 */
export const resolveDialogCloseLabel = ({
  closeLabel,
  title,
}: Pick<DialogProps, 'closeLabel' | 'title'>): string =>
  closeLabel ?? `Close ${title}`;
