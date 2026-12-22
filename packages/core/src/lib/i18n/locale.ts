import type { DatePickerSharedProps } from '../interfaces/date-picker.interface';
import {
  DEFAULT_MESSAGES,
  type UdixioMessages,
  type UdixioMessagesOverride,
} from './messages';

/** The first day of the week: 0 is Sunday, 1 is Monday. */
export type WeekStartDay = NonNullable<DatePickerSharedProps['weekStartDay']>;

/** What an application gives a locale provider. */
export interface LocaleOptions {
  /** A BCP 47 tag (`fr`, `ar-EG`) for the dates the components format. */
  locale?: string;
  /** The first day of the week in the calendars. */
  weekStartDay?: WeekStartDay;
  /** The texts of the components in this language. */
  messages?: UdixioMessagesOverride;
}

/** What a component reads: every message has a text. */
export interface ResolvedLocale {
  /** The tag the dates are formatted in; `default` is the locale of the browser or of the server. */
  locale: string;
  weekStartDay: WeekStartDay;
  messages: UdixioMessages;
}

/** The locale of a component outside any provider. */
export const DEFAULT_LOCALE: ResolvedLocale = {
  locale: 'default',
  weekStartDay: 0,
  messages: DEFAULT_MESSAGES,
};

/**
 * Fills the gaps of a provider's options with the enclosing provider, or with the defaults. A component's own prop
 * (`closeLabel`, `placeholder`, `locale`…) comes before what this returns: the adapters read it only when the prop is not set.
 */
export function resolveLocale(
  { locale, weekStartDay, messages }: LocaleOptions,
  parent: ResolvedLocale = DEFAULT_LOCALE,
): ResolvedLocale {
  return {
    locale: locale ?? parent.locale,
    weekStartDay: weekStartDay ?? parent.weekStartDay,
    messages: messages
      ? mergeMessages(parent.messages, messages)
      : parent.messages,
  };
}

function mergeMessages(
  base: UdixioMessages,
  override: UdixioMessagesOverride,
): UdixioMessages {
  const merged = { ...base };
  for (const component of Object.keys(base) as (keyof UdixioMessages)[])
    mergeComponent(merged, component, override);
  return merged;
}

/** Merges the texts of one component; a text given as `undefined` counts as left out. */
function mergeComponent<Component extends keyof UdixioMessages>(
  merged: UdixioMessages,
  component: Component,
  override: UdixioMessagesOverride,
): void {
  const given = Object.entries(override[component] ?? {}).filter(
    ([, text]) => text !== undefined,
  );
  if (given.length === 0) return;
  merged[component] = { ...merged[component], ...Object.fromEntries(given) };
}
