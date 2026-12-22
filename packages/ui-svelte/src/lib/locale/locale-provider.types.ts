import type { LocaleOptions } from '@udixio/core';
import type { Snippet } from 'svelte';

export interface SvelteLocaleProviderProps extends LocaleOptions {
  /** Content rendered inside the provider. */
  children?: Snippet;
}
