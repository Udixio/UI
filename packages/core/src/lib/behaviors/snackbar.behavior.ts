import type { SnackbarProps } from '../interfaces';
import { DEFAULT_MESSAGES, type UdixioMessages } from '../i18n';

/** @deprecated Read `DEFAULT_MESSAGES.snackbar.close`. */
export const SNACKBAR_DEFAULT_CLOSE_LABEL = DEFAULT_MESSAGES.snackbar.close;

/** The accessible name of the snackbar's built-in close button: `closeLabel` when given, otherwise the message of the locale provider. */
export const resolveSnackbarCloseLabel = (
  { closeLabel }: Pick<SnackbarProps, 'closeLabel'>,
  messages: UdixioMessages = DEFAULT_MESSAGES,
): string => closeLabel ?? messages.snackbar.close;
