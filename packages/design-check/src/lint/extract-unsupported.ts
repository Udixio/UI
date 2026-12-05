import { extname } from 'node:path';
import type { Extraction, Extractor } from './model';

/**
 * The extractor of the templates the lint does not read yet: Angular `.html` templates and Svelte `.svelte` files. It
 * reads nothing, but it does not let them pass unseen: each resolves as unsupported, and the lint says so.
 */
export const templateExtractor: Extractor = {
  extensions: new Set(['.html', '.svelte']),
  extract(path): Extraction {
    return {
      status: 'unsupported',
      framework: extname(path) === '.svelte' ? 'svelte' : 'angular',
    };
  },
};
