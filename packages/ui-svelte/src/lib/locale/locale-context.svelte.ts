import { getContext, setContext } from 'svelte';
import { DEFAULT_LOCALE, type ResolvedLocale } from '@udixio/core';

export const LOCALE_CONTEXT = Symbol('udixio-locale-context');

export const setLocaleContext = (locale: () => ResolvedLocale) =>
  setContext(LOCALE_CONTEXT, locale);

/**
 * The locale of the nearest `LocaleProvider`, or the English defaults: for a component of yours that follows the same language.
 * Call it while the component initialises, and read `.current` where the text is used so that it follows a change of language.
 */
export const getLocale = (): { readonly current: ResolvedLocale } => {
  const provided = getContext<(() => ResolvedLocale) | undefined>(
    LOCALE_CONTEXT,
  );
  return {
    get current() {
      return provided?.() ?? DEFAULT_LOCALE;
    },
  };
};
