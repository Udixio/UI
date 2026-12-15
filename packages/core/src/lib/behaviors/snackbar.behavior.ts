import type { SnackbarProps } from '../interfaces';

/** The default accessible name of the snackbar's built-in close button, in English. */
export const SNACKBAR_DEFAULT_CLOSE_LABEL = 'Close the snackbar';

/** The accessible name of the snackbar's built-in close button: `closeLabel` when given, otherwise the English default. */
export const resolveSnackbarCloseLabel = ({
  closeLabel,
}: Pick<SnackbarProps, 'closeLabel'>): string =>
  closeLabel ?? SNACKBAR_DEFAULT_CLOSE_LABEL;
