import type { SideSheetProps } from '../interfaces';
import { DEFAULT_MESSAGES, formatMessage, type UdixioMessages } from '../i18n';

/**
 * The accessible name of the side sheet's built-in close button: `closeLabel` when given, otherwise the message of the
 * locale provider (`Close <title>`, or `Close` without a title, in English).
 */
export const resolveSideSheetCloseLabel = (
  { closeLabel, title }: Pick<SideSheetProps, 'closeLabel' | 'title'>,
  messages: UdixioMessages = DEFAULT_MESSAGES,
): string =>
  closeLabel ??
  (title
    ? formatMessage(messages.sideSheet.closeTitled, { title })
    : messages.sideSheet.close);
