import type { Extractor } from './model';

/**
 * The Angular templates: the `.html` files of an Angular project. The lint does not read them yet, but it does not let
 * them pass unseen: each resolves as unsupported, and the lint names it. Elsewhere an `.html` file is a page, not a
 * template, so the lint does not take it up (see extractorsFor).
 */
export const angularTemplateExtractor: Extractor = {
  extensions: new Set(['.html']),
  extract: () => ({ status: 'unsupported', framework: 'angular' }),
};

/** The Svelte components, the `.svelte` files: not read yet, and reported as the Angular templates are. */
export const svelteTemplateExtractor: Extractor = {
  extensions: new Set(['.svelte']),
  extract: () => ({ status: 'unsupported', framework: 'svelte' }),
};
