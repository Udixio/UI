import type { DialogProps } from '../interfaces';
import { DEFAULT_MESSAGES, formatMessage, type UdixioMessages } from '../i18n';

/**
 * The accessible name of the close button of a full-screen dialog: `closeLabel` when given, otherwise the message of the
 * locale provider (`Close <title>` in English).
 */
export const resolveDialogCloseLabel = (
  { closeLabel, title }: Pick<DialogProps, 'closeLabel' | 'title'>,
  messages: UdixioMessages = DEFAULT_MESSAGES,
): string => closeLabel ?? formatMessage(messages.dialog.close, { title });
