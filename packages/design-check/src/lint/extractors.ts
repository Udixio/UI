import type { Framework as ProjectFramework } from '../project-kind';
import { reactExtractor } from './extract-react';
import {
  angularTemplateExtractor,
  svelteTemplateExtractor,
} from './extract-unsupported';
import type { Extractor } from './model';

/**
 * The extractors that read the files of a project written for the framework: the React ones, and the Svelte components
 * (a `.svelte` file is one in any project), and the Angular templates only in an Angular project, where an `.html`
 * file is a template and not a page.
 */
export function extractorsFor(
  framework: ProjectFramework,
): readonly Extractor[] {
  return [
    reactExtractor,
    svelteTemplateExtractor,
    ...(framework === 'angular' ? [angularTemplateExtractor] : []),
  ];
}
