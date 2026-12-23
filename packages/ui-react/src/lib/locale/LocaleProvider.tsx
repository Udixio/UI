'use client';

import {
  DEFAULT_LOCALE,
  resolveLocale,
  type LocaleOptions,
  type ResolvedLocale,
} from '@udixio/core';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

const LocaleContext = createContext<ResolvedLocale>(DEFAULT_LOCALE);

export type ReactLocaleProviderProps = LocaleOptions & {
  children?: ReactNode;
};

/**
 * Gives every component under it the language of the application: the texts they write themselves, the locale of the dates and the
 * first day of the week. What is left out comes from the enclosing provider, or from the English defaults, and a component's own prop
 * always wins. It renders no element and does not set the reading direction: set `lang` and `dir` on the document.
 *
 * Keep the `messages` object constant between renders (a module constant, an imported JSON file): a new object renders its readers again.
 */
export const LocaleProvider = ({
  locale,
  weekStartDay,
  messages,
  children,
}: ReactLocaleProviderProps) => {
  const parent = useContext(LocaleContext);
  const value = useMemo(
    () => resolveLocale({ locale, weekStartDay, messages }, parent),
    [locale, weekStartDay, messages, parent],
  );
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
};

/** The locale of the nearest `LocaleProvider`, or the English defaults: for a component of yours that follows the same language. */
export const useLocale = (): ResolvedLocale => useContext(LocaleContext);
