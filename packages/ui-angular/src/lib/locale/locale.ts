import {
  InjectionToken,
  computed,
  inject,
  isSignal,
  signal,
  type Provider,
  type Signal,
} from '@angular/core';
import {
  DEFAULT_LOCALE,
  resolveLocale,
  type LocaleOptions,
  type ResolvedLocale,
} from '@udixio/core';

const LOCALE = new InjectionToken<Signal<ResolvedLocale>>('UDIXIO_LOCALE', {
  providedIn: 'root',
  factory: () => signal(DEFAULT_LOCALE).asReadonly(),
});

/**
 * Gives the components the language of the application: the texts they write themselves, the locale of the dates and the first day of
 * the week. Provide it in the application config, or in the `providers` of a component for the part of the page under it. What is left
 * out comes from the enclosing provider, or from the English defaults, and a component's own input always wins. It does not set the
 * reading direction: set `lang` and `dir` on the document.
 *
 * For a language that changes while the application runs, pass a function, which runs in an injection context and may return a signal:
 * `provideLocale(() => inject(LanguageService).locale)`.
 */
export function provideLocale(
  options: LocaleOptions | (() => LocaleOptions | Signal<LocaleOptions>),
): Provider {
  return {
    provide: LOCALE,
    useFactory: (): Signal<ResolvedLocale> => {
      const parent = inject(LOCALE, { skipSelf: true, optional: true });
      const given = typeof options === 'function' ? options() : options;
      return computed(() =>
        resolveLocale(isSignal(given) ? given() : given, parent?.()),
      );
    },
  };
}

/** The locale of the nearest `provideLocale`, or the English defaults: for a component of yours that follows the same language. */
export function injectLocale(): Signal<ResolvedLocale> {
  return inject(LOCALE);
}
