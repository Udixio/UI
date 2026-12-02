import type { SideSheetProps } from '../interfaces';

/**
 * The accessible name of the side sheet's built-in close button: `closeLabel` when given, otherwise
 * `Close <title>`, or `Close` without a title. The default is English; a page in another language passes `closeLabel`.
 */
export const resolveSideSheetCloseLabel = ({
  closeLabel,
  title,
}: Pick<SideSheetProps, 'closeLabel' | 'title'>): string =>
  closeLabel ?? (title ? `Close ${title}` : 'Close');
